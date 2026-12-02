"""Import approved DOCX sources; explicit replacements only. Does not change maintenance v1."""
from pathlib import Path
import hashlib,json,re
from docx import Document
ROOT=Path(__file__).resolve().parents[1]/'supabase/functions/documents/templates'
COMMON={
 'localidad':('Localidad','text','',True),'fecha_contrato':('Fecha del contrato','text','',True),
 'karma_razon_social':('Razón social de Karma','text','',True),'karma_nif':('NIF de Karma','text','',True),
 'karma_domicilio':('Domicilio de Karma','text','',True),'karma_representante':('Representante de Karma','text','',True),
 'karma_email':('Correo de Karma','email','info@karmawebs.com',True),
 'cliente_razon_social':('Razón social del cliente','text','',True),'cliente_nif':('NIF/CIF del cliente','text','',True),
 'cliente_domicilio':('Domicilio del cliente','text','',True),'cliente_representante':('Representante del cliente','text','',True),
 'cliente_email':('Correo del firmante','email','',True),'cliente_firmante':('Nombre del firmante','text','',True),
 'fecha_inicio':('Fecha de inicio','date','',True),'forma_pago':('Forma de pago','text','',True),
 'observaciones_particulares':('Condiciones particulares','textarea','Sin condiciones particulares adicionales',False),
 'clausulas_adicionales':('Cláusulas adicionales','textarea','Sin cláusulas adicionales',False),
 'iva_porcentaje':('IVA (%)','number','21',True),
}
def field(label,type='text',default='',required=True,**kw): return dict(label=label,type=type,default=default,required=required,**kw)
def schema(extra): return {**{k:field(*v) for k,v in COMMON.items()},**extra}
def records(path):
 d=Document(path); out=[]
 for child in d.element.body:
  if child.tag.endswith('}p'):
   text=''.join(child.itertext()) # use paragraph object for correct runs
   from docx.text.paragraph import Paragraph
   text=Paragraph(child,d).text.strip()
   if text: out.append({'kind':'heading' if re.match(r'^\d+(?:\.\d+)?\s',text) else 'paragraph','text':text})
  elif child.tag.endswith('}tbl'):
   from docx.table import Table
   for row in Table(child,d).rows:
    out.append({'kind':'row','text':'\t'.join(c.text.strip() for c in row.cells)})
 return out
# Signatures are appended by the existing signing engine, not empty signature pages.
sig=[]
def row(k,label):return {'kind':'row','text':label+'\t{{'+k+'}}'}
def finish(key,name,path,blocks,ui,cover,subs):
 for b in blocks:
  for a,v in subs.items(): b['text']=b['text'].replace(a,v)
 placeholders=set(re.findall(r'\{\{(\w+)\}\}',json.dumps(blocks,ensure_ascii=False)))
 fields=list(dict.fromkeys([*ui,*sorted(placeholders)]))
 obj=dict(key=key,version=1,name=name,source_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),source_file=path.name,blocks=blocks,fields=fields,signers=['client','karma'],ui=ui,cover=cover)
 (ROOT/(key+'.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
 audit=dict(source_sha256=obj['source_sha256'],paragraphs_and_rows=records(path),commercial_substitutions=subs)
 (ROOT/(key+'.source.json')).write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
# Hosting: retain the complete contract body, including every resource and condition table.
p=Path('/Users/karma/Desktop/Contrato_Servidor_y_Dominio_Karma.docx');blocks=records(p)
blocks=blocks[next(i for i,b in enumerate(blocks) if b['text'].startswith('En {{localidad}}')):]
blocks=[b for b in blocks if not any(t in b['text'] for t in ['{{firma_','{{fecha_firma_'])]
blocks.insert(0,{'kind':'title','text':'Contrato de servidor y dominio'})
blocks+= [row('observaciones_particulares','Condiciones particulares'),row('resumen_economico','Desglose económico por periodicidad')]+sig
ui=schema({'plan_servidor':field('Tipo de servidor','select','Básico',options=['Básico','Avanzado','Personalizado']),
 'dominio_principal':field('Dominio principal'),'fecha_vencimiento':field('Fecha de vencimiento','date'),
 'precio_plan_anual':field('Precio anual del servidor sin IVA (€)','number','100'),
 'correos_incluidos':field('Cuentas de correo incluidas','number','2'),
 'precio_correo_adicional':field('Precio anual por correo adicional sin IVA (€)','number','10'),
 'especificaciones_tecnicas':field('Especificaciones técnicas','textarea','3 GB SSD; 1 GB RAM garantizada; 1 vCore dedicado; transferencia ilimitada dentro de las condiciones de uso; cPanel; LiteSpeed; alojamiento WordPress; 1 dominio; SSL; 2 cuentas; copias automáticas semanales'),
 'correos':field('Cuentas de correo adicionales','list','[]',False,columns=[field('Cuenta',key='concepto'),field('Fecha de alta','date',key='fecha')]),
 'dominios_extra':field('Dominios adicionales','list','[]',False,columns=[field('Dominio',key='concepto'),field('Precio anual sin IVA (€)','number',key='precio'),field('Vencimiento propio','date',key='fecha')]),
 'extras':field('Servicios adicionales','list','[]',False,columns=[field('Concepto',key='concepto'),field('Precio sin IVA (€)','number',key='precio'),field('Periodicidad','select','Puntual',options=['Puntual','Mensual','Trimestral','Anual'],key='periodicidad')])})
finish('hosting','Contrato de servidor y dominio',p,blocks,ui,{'label':'SERVIDOR Y DOMINIO','lines':['Contrato de','servidor y dominio']},{'{{medio_pago}}':'{{forma_pago}}','Correos adicionales: 10 €':'Correos adicionales: {{precio_correo_adicional}} €'})
# Web: commercial variables replace repeated percentages and phase estimates consistently.
p=Path('/Users/karma/Desktop/Karma - Contrato de diseño web.docx');blocks=records(p);blocks[0]['kind']='title'
blocks=[b for b in blocks if not b['text'].startswith(('Por Karma','Firma:'))]
for b in blocks:
 if b['text'].startswith('PRESTADOR'): b['text']=b['text'].replace('[Nombre o razón social]','{{karma_razon_social}}').replace('[NIF]','{{karma_nif}}').replace('[domicilio]','{{karma_domicilio}}').replace('[correo]','{{karma_email}}')
 if b['text'].startswith('CLIENTE'): b['text']=b['text'].replace('[Nombre o razón social]','{{cliente_razon_social}}').replace('[NIF/CIF]','{{cliente_nif}}').replace('[domicilio]','{{cliente_domicilio}}').replace('[correo]','{{cliente_email}}').replace('[nombre y cargo]','{{cliente_representante}}')
 b['text']=b['text'].replace('50 % inicial','{{pago_inicial_porcentaje}} % inicial').replace('50 % restante','{{pago_final_porcentaje}} % restante')
 if b['text'].startswith('Diseño y desarrollo.'):b['text']=b['text'].replace('una a dos semanas','{{plazo_diseno}}')
 if b['text'].startswith('Modificaciones y adaptación móvil.'):b['text']=b['text'].replace('una a dos semanas','{{plazo_revision}}')
blocks += [{'kind':'heading','text':'Anexo — propuesta comercial aceptada'}]+[row(k,l) for k,l in [('referencia_propuesta','Referencia y fecha de la propuesta'),('nombre_proyecto','Proyecto'),('dominio_principal','Dominio'),('descripcion_proyecto','Descripción'),('detalle_paginas','Arquitectura y páginas'),('detalle_funcionalidades','Funcionalidades'),('detalle_servicios','Servicios adicionales'),('fecha_inicio','Inicio'),('plazo_presentacion','Presentación del prototipo'),('plazo_validacion','Revisión definitiva'),('plazo_entrega','Entrega y tutoría'),('forma_pago','Forma de pago'),('condiciones_pago','Condiciones de pago'),('resumen_economico','Precio e impuestos'),('observaciones_particulares','Condiciones particulares'),('clausulas_adicionales','Cláusulas adicionales')]]+sig
ui=schema({'referencia_propuesta':field('Referencia y fecha de la propuesta aceptada'),'nombre_proyecto':field('Nombre del proyecto'),'dominio_principal':field('Dominio (si está disponible)','text','No determinado',False),'descripcion_proyecto':field('Descripción del proyecto','textarea'),
 'paginas':field('Arquitectura y páginas contratadas','list','[]',True,columns=[field('Página y ubicación en la arquitectura',key='concepto')]),
 'funcionalidades':field('Funcionalidades incluidas','list','[]',True,columns=[field('Funcionalidad',key='concepto')]),
 'servicios':field('Servicios adicionales incluidos en el precio del proyecto','list','[]',False,columns=[field('Servicio',key='concepto')]),
 'precio_proyecto':field('Precio total del proyecto sin IVA (€)','number'),
 'pago_inicial_porcentaje':field('Pago inicial (%)','number','50'),'pago_final_porcentaje':field('Pago final (%)','number','50'),
 'condiciones_pago':field('Condiciones de pago','textarea','Pago inicial tras la aceptación y emisión de factura; pago final tras la revisión y aprobación definitiva.'),
 'plazo_materiales':field('Recopilación de materiales','text','una semana'),'plazo_diseno':field('Diseño y desarrollo','text','una a dos semanas'),'plazo_presentacion':field('Presentación del prototipo','text','Tras el diseño y desarrollo'),'plazo_revision':field('Modificaciones y adaptación móvil','text','una a dos semanas'),'plazo_validacion':field('Revisión definitiva','text','Tras las modificaciones y adaptación móvil'),'plazo_entrega':field('Publicación, entrega y tutoría','text','Tras la validación y el pago completo')})
finish('web_design','Contrato de diseño web',p,blocks,ui,{'label':'DISEÑO WEB','lines':['Contrato de','diseño web']},{'[localidad]':'{{localidad}}','[fecha]':'{{fecha_contrato}}','[referencia y fecha]':'{{referencia_propuesta}}','aproximadamente una semana':'aproximadamente {{plazo_materiales}}'})
# Social: preserve scope and liability clauses; parameterize the explicitly customizable commercial terms.
p=Path('/Users/karma/Desktop/Karma_Contrato_base_Redes_Sociales.docx');blocks=records(p);blocks[0]['kind']='title'
blocks=[b for b in blocks if not b['text'].startswith(('Firma de Karma:','Fecha: ____'))]
subs={'Modelo estándar':'Condiciones acordadas','650 €':'{{cuota_mensual}} €','3 o 6 meses, según contratación':'{{duracion_meses}} meses','Aproximadamente 12 al mes':'Aproximadamente {{publicaciones}} al mes','Ilimitadas':'{{historias}}','Instagram y Facebook (contenido duplicado)':'{{plataformas}}','1 sesión mensual de 2 a 4 horas (máximo 4 horas)':'{{sesiones}} sesión/es mensuales de {{horas_min}} a {{horas_max}} horas (máximo {{horas_max}} horas)','Reunión mensual e informe trimestral':'{{reuniones}}; informe {{informe_periodicidad}}','Entre los días 1 y 4 de cada mes':'{{plazo_pago}}','entre los días 1 y 4 de cada mes':'{{plazo_pago}}','al menos una reunión mensual':'{{reuniones}}','aproximadamente doce publicaciones mensuales':'aproximadamente {{publicaciones}} publicaciones mensuales','historias sin límite numérico':'historias: {{historias}}','una sesión mensual de fotografía y vídeo':'{{sesiones}} sesión/es mensuales de fotografía y vídeo','de dos a cuatro horas, con un máximo de cuatro horas por sesión':'de {{horas_min}} a {{horas_max}} horas, con un máximo de {{horas_max}} horas por sesión','siete días laborables':'{{aprobacion_dias}} días laborables','un informe trimestral':'un informe {{informe_periodicidad}}','tres o seis meses de acuerdo con las condiciones particulares':'{{duracion_meses}} meses de acuerdo con las condiciones particulares','El servicio se centra en Instagram; Facebook actúa como canal secundario de difusión del mismo contenido, sin una estrategia editorial independiente.':'Plataformas y distribución del contenido: {{plataformas}}.'}
blocks.insert(2,{'kind':'heading','text':'Condiciones particulares de la contratación'})
common_rows=[('fecha_contrato','Fecha del contrato'),('localidad','Localidad'),('karma_razon_social','Razón social de Karma'),('karma_nif','NIF de Karma'),('karma_domicilio','Domicilio de Karma'),('karma_representante','Representante de Karma'),('karma_email','Correo de Karma'),('cliente_razon_social','Razón social del cliente'),('cliente_nif','NIF/CIF del cliente'),('cliente_domicilio','Domicilio del cliente'),('cliente_representante','Representante del cliente'),('cliente_email','Correo del cliente'),('fecha_inicio','Inicio'),('fecha_fin','Finalización'),('forma_pago','Forma de pago'),('servicios_incluidos','Servicios incluidos'),('servicios_excluidos','Servicios excluidos'),('detalle_servicios','Servicios adicionales'),('resumen_economico','Cuota e impuestos'),('observaciones_particulares','Condiciones particulares'),('clausulas_adicionales','Cláusulas adicionales')]
blocks[3:3]=[row(k,l) for k,l in common_rows];blocks+=sig
ui=schema({'cuota_mensual':field('Cuota mensual sin IVA (€)','number','650'),'duracion_meses':field('Duración contractual (meses)','select','3',options=['3','6']),'fecha_fin':field('Fecha de finalización','date'),
 'plataformas':field('Plataformas y distribución del contenido','textarea','Instagram como plataforma principal; Facebook como canal secundario con contenido duplicado, sin estrategia editorial independiente'),
 'publicaciones':field('Publicaciones aproximadas por mes','number','12'),'historias':field('Condiciones de las historias','text','Ilimitadas'),
 'sesiones':field('Sesiones de contenido al mes','number','1'),'horas_min':field('Duración mínima de sesión (horas)','number','2'),'horas_max':field('Duración máxima de sesión (horas)','number','4'),
 'reuniones':field('Reuniones de seguimiento','text','al menos una reunión mensual'),'informe_periodicidad':field('Periodicidad del informe','text','trimestral'),'aprobacion_dias':field('Aprobación de contenido (días laborables)','number','7'),'plazo_pago':field('Plazo de pago mensual','text','entre los días 1 y 4 de cada mes'),
 'servicios_incluidos':field('Servicios incluidos','textarea','Estrategia, planificación, producción, diseño, edición, redacción, programación, publicación y seguimiento'),
 'servicios_excluidos':field('Servicios excluidos','textarea','Gestión de comunidad, publicidad de pago y trabajos independientes de diseño gráfico o web'),
 'servicios':field('Servicios adicionales incluidos en la cuota','list','[]',False,columns=[field('Servicio',key='concepto')])})
finish('social','Contrato de gestión de redes sociales',p,blocks,ui,{'label':'REDES SOCIALES','lines':['Contrato de gestión','de redes sociales']},subs)
print('Imported hosting, web_design, social; maintenance unchanged.')
