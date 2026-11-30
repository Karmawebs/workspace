"""Read-only source reconciliation. Emits a reviewed, idempotent SQL import; never connects to Money.
Run with bundled Python (openpyxl), source folder, Money client JSON and output folder.
Original workbooks are never changed. Generated files contain private data and belong outside git.
"""
import csv,datetime as dt,hashlib,json,re,sys,unicodedata,uuid
from pathlib import Path
import openpyxl

source,client_file,out=map(Path,sys.argv[1:4]);out.mkdir(parents=True,exist_ok=True)
workspace='a2f2782b-0d3a-4d3e-8e5b-faadd94b756f'
today=dt.date(2026,11,30)
uid=lambda key:str(uuid.uuid5(uuid.UUID(workspace),'network:'+key))
dump=lambda x:json.dumps(x,ensure_ascii=False,default=str,separators=(',',':'))
def sql(v):
 if v is None:return 'null'
 if isinstance(v,bool):return 'true' if v else 'false'
 if isinstance(v,(int,float)):return str(v)
 if isinstance(v,(dict,list)):return "'"+dump(v).replace("'","''")+"'::jsonb"
 return "'"+str(v).replace("'","''")+"'"
def date(v):
 if v is None:return None
 if isinstance(v,(dt.datetime,dt.date)):return v.strftime('%Y-%m-%d')
 return (dt.datetime(1899,12,30)+dt.timedelta(days=v)).strftime('%Y-%m-%d')
def canon(v):return re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',v.lower()).encode('ascii','ignore').decode())
def domain(v):return re.sub(r'^www\.','',re.sub(r'^https?://','',v or '').split('/')[0].lower())
wb=openpyxl.load_workbook(source/'Network - Excel maestro.xlsx',data_only=True)
sheets={s.title:[list(r) for r in s.values if any(v is not None for v in r)] for s in wb}
seed=json.loads(re.search(r'<script id="seed" type="application/json">(.*?)</script>',(source/'Network - Karma V2.2.html').read_text(),re.S)[1])
# Independently compare every functional row to the HTML reference (Excel dates are typed).
checks={}
for sheet,key,datecols in [('Inventario','inventario',[9,10]),('Renovaciones','renovaciones',[4,9,10]),('Incidencias','incidencias',[]),('Sered origen','sered',[2,3]),('Excel origen','excel',[3,4])]:
 rows=sheets[sheet][1:];expected=seed[key]
 def normal(r):
  r=list(r)
  for i in datecols:r[i]=date(r[i])
  return r
 assert sorted(map(normal,rows),key=lambda r:str(r[0]))==sorted(map(normal,expected),key=lambda r:str(r[0])),f'Discrepancy {sheet}'
 checks[sheet]=len(rows)
assert len(sheets['Alojamientos'])-1==len(seed['alojamientos'])
for r in sheets['Alojamientos'][1:]:
 h=next(h for h in seed['alojamientos'] if h[0]==r[0])
 assert r[:7]==h[:7] and date(r[7])==date(h[7]) and r[8]==h[8] and date(r[10])==date(h[9])
 assert round(r[9],2)==round(r[6]*(12 if r[5]=='Mensual' else 1),2)
raw_csv=list(csv.DictReader((source/'dominios.csv').open(encoding='utf-8-sig')))
csv_rows={}
for i,r in enumerate(raw_csv,2):
 name=r['Nombre de Dominio'].strip().lower();item={'row':i,'name':name,'registered_on':dt.datetime.strptime(r['Fecha de Registro'],'%d/%m/%Y').date().isoformat(),'expires_on':dt.datetime.strptime(r['Fecha de Vencimiento'],'%d/%m/%Y').date().isoformat(),'auto_renew':r['Autorenovación']=='Habilitada','status':r['Estado']}
 csv_rows.setdefault(name,[]).append(item)
for i,r in enumerate(seed['sered']):
 actual=raw_csv[i]
 assert [r[1],date(r[2]),date(r[3]),r[4],r[5]]==[actual['Nombre de Dominio'],dt.datetime.strptime(actual['Fecha de Registro'],'%d/%m/%Y').date().isoformat(),dt.datetime.strptime(actual['Fecha de Vencimiento'],'%d/%m/%Y').date().isoformat(),actual['Autorenovación'],actual['Estado']]
clients=json.loads(client_file.read_text())
statements=[]; counts={};issues=[];maps=[]
def add(table,row,conflict='do nothing'):
 counts[table]=counts.get(table,0)+1
 statements.append('insert into public.kw_network_'+table+'('+','.join(row)+') values('+','.join(sql(v) for v in row.values())+') on conflict '+conflict+';')
def issue(key,title,description,domain_id=None,contract_id=None,priority='normal'):
 issues.append(dict(id=uid('issue:'+key),workspace_id=workspace,source_key=key,title=title,description=description,domain_id=domain_id,contract_id=contract_id,priority=priority))
add('settings',{'workspace_id':workspace,'notice_days':30,'es_price':10,'com_price':10})
for code,name,price,months in [('H/D','Hosting + dominio',100,12),('H','Hosting',None,12),('D','Dominio',None,12),('M','Mantenimiento',None,1),('P','Personalizado',None,12)]:add('packages',dict(id=uid('package:'+code),workspace_id=workspace,name=name,price=price,months=months))
for h in seed['alojamientos']:add('hosts',dict(id=uid(h[0]),workspace_id=workspace,source_key=h[0],name=h[2],plan=h[3],category=h[4],months=1 if h[5]=='Mensual' else 12,cost=h[6],expires_on=date(h[7]),payment_on=date(h[9]),status=h[8],verification='review'))
for r in seed['inventario']:
 rows=csv_rows.get(r[1],[])
 same=lambda key:rows[0][key] if rows and all(x[key]==rows[0][key] for x in rows) else None
 cost=next((x[9] for x in reversed(seed['excel']) if x[2]==r[1] and x[9] is not None and x[9]>0),None)
 add('domains',dict(id=uid(r[0]),workspace_id=workspace,name=r[1],provider='Sered' if rows else 'Por verificar',status=same('status') or 'Sin registro',auto_renew=same('auto_renew'),registered_on=same('registered_on'),expires_on=same('expires_on'),cost=cost,cost_verification='historical' if cost is not None else 'review',host_id=uid(r[14]) if r[14] else None,classification=r[2],source_rows=rows,last_import_at='2026-11-30T19:00:00Z' if rows else None))
# Group same-brand hosting + extra domains into one commercial contract, retaining all original rows.
groups={}
for r in seed['renovaciones']:
 stem=r[2].rsplit('.',1)[0]
 groups.setdefault(stem,[]).append(r)
for stem,rs in groups.items():
 rs=sorted(rs,key=lambda r:r[3]=='D');main=rs[0];cid=uid('contract:'+stem)
 matches=[c for c in clients if domain(c.get('website')) in [r[2] for r in rs] or canon(c['name'])==canon(stem)]
 match=matches[0] if len(matches)==1 else None
 if stem=='masajesmassein':match=next(c for c in clients if domain(c.get('website'))=='masajesmassein.es')
 cancelled=all(r[5]=='Cancelado' for r in rs)
 status='cancelled' if cancelled else 'active' if stem=='masajesmassein' else 'review'
 hosting=any(r[3] in ('H','H/D') for r in rs)
 host=next((h for h in seed['alojamientos'] if h[2] in [r[2] for r in rs]),None)
 title=match['name'] if match else main[2]
 add('contracts',dict(id=cid,workspace_id=workspace,source_key='EXCEL:'+stem,title=title,money_client_id=match['id'] if match else None,package_id=uid('package:'+main[3]),host_id=uid(host[0]) if host else None,includes_hosting=hosting,status=status,months=12,notice_days=30,notes='Tarifas y periodicidad importadas como referencia histórica. Confirmar fecha comercial.' if stem!='masajesmassein' else 'Contrato confirmado por solicitud: paquete 100 € + dominio extra 10 €. Fecha de facturación por verificar.'))
 maps.append({'contract':title,'domains':[r[2] for r in rs],'money_client':match['name'] if match else None,'basis':'exact website/name' if match else 'unmatched'})
 lines=[]
 for i,r in enumerate(rs):
  line=dict(domain_id=uid(r[1]),kind='package' if i==0 and hosting else 'domain',label='Hosting + dominio · '+r[2] if i==0 and hosting else r[2],quantity=1,price=r[6]);lines.append(line)
  add('services',dict(id=uid('service:'+r[2]),workspace_id=workspace,contract_id=cid,**line))
 amount=round(sum(r[6] for r in rs),2) if all(r[6] is not None for r in rs) else None
 original=date(main[4]);original_past=original<=today.isoformat()
 add('renewals',dict(id=uid('history:'+stem),workspace_id=workspace,contract_id=cid,source_key='EXCEL:'+stem+':2026',cycle_on=original,billing_on=original,months=12,notice_days=30,status='historical' if original_past else 'cancelled' if cancelled else 'review',amount=amount,lines=lines,source_data=rs,evidence='Excel 2026: '+', '.join(r[5] for r in rs)+'. No acredita factura ni cobro.'))
 if not cancelled:
  issue('verify:'+stem,'Confirmar ciclo comercial · '+title,'Verificar facturación histórica, fecha y tarifa futura. No se ha registrado deuda ni generado factura.',contract_id=cid)
  if original_past:
   suggested=date(main[9]) if main[9] else str(int(original[:4])+1)+original[4:]
   add('renewals',dict(id=uid('proposal:'+stem),workspace_id=workspace,contract_id=cid,source_key='PROPOSAL:'+stem,cycle_on=suggested,billing_on=suggested,months=12,notice_days=30,status='review',amount=amount,lines=lines,evidence='Fecha propuesta, no confirmada. Tarifa histórica salvo contrato Massein confirmado.'))
 if not match:issue('client:'+stem,'Vincular cliente de Money · '+main[2],'Sin coincidencia exacta y única con el CRM. Seleccione el cliente real; no se ha creado uno nuevo.',contract_id=cid)
 if len(rs)>1 and len({date(r[4]) for r in rs})>1:issue('group:'+stem,'Confirmar fecha única del contrato · '+title,'Agrupados hosting y dominios del mismo nombre. Las fechas originales difieren y se conservan en el histórico: '+', '.join(date(r[4]) for r in rs),contract_id=cid)
for h in seed['alojamientos']:
 if h[4]!='Dedicado cliente' or any(h[2]==r[2] for r in seed['renovaciones']):continue
 matches=[c for c in clients if domain(c.get('website'))==h[2]]
 match=matches[0] if len(matches)==1 else None;cid=uid('host-contract:'+h[2]);title=match['name'] if match else h[2]
 add('contracts',dict(id=cid,workspace_id=workspace,source_key='HOST:'+h[2],title=title,money_client_id=match['id'] if match else None,package_id=uid('package:H'),host_id=uid(h[0]),includes_hosting=True,status='review',months=12,notice_days=30,notes='Alojamiento dedicado asociado en origen. Tarifa y fecha comerciales sin confirmar. No se convierte el coste del proveedor en precio de venta.'))
 add('services',dict(id=uid('host-service:'+h[2]),workspace_id=workspace,contract_id=cid,domain_id=uid(h[1]),kind='package',label='Alojamiento · '+h[2],quantity=1,price=None))
 issue('host-commercial:'+h[2],'Confirmar contrato de alojamiento · '+title,'Existe alojamiento dedicado, sin tarifa ni ciclo comercial confirmados.',contract_id=cid)
 maps.append({'contract':title,'domains':[h[2]],'money_client':match['name'] if match else None,'basis':'exact website' if match else 'unmatched'})
for r in seed['incidencias']:issue(r[0],r[2]+' · '+r[5],r[6]+' '+r[7],domain_id=uid(r[1]),priority={'Crítica':'critical','Alta':'high','Media':'normal','Baja':'low'}.get(r[3],'normal'))
for r in issues:add('issues',r)
hashes={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in source.iterdir() if f.suffix in('.xlsx','.csv','.html')}
digest=hashlib.sha256(dump(hashes).encode()).hexdigest()
add('imports',dict(id=uid('initial-import'),workspace_id=workspace,digest=digest,filename='Migración inicial · Excel maestro + Sered + referencia V2.2',source={'hashes':hashes,'excel':sheets,'csv':raw_csv}))
# Entire import is serialized and skipped on repeat, so edits made since the first import survive.
body='\n'.join(statements)
script="do $import$ begin perform pg_advisory_xact_lock(hashtextextended('network-initial',0)); if exists(select 1 from public.kw_network_imports where workspace_id="+sql(workspace)+" and digest="+sql(digest)+") then return; end if;\n"+body+'\nend $import$;\n'
# Safe additive reconciliation for already-imported installations: include dedicated hosts
# lacking a commercial record, without rewriting any existing contract or historical cycle.
supplement=[s for s in statements if any(uid('host-contract:'+h[2]) in s for h in seed['alojamientos'] if h[4]=='Dedicado cliente' and not any(h[2]==r[2] for r in seed['renovaciones']))]
script+='\n'.join(supplement)+'\n'
script+='insert into public.kw_network_imports(workspace_id,digest,filename,source) values('+','.join(map(sql,[workspace,hashes['dominios.csv'],'dominios.csv · fuente inicial',list(csv_rows.values())]))+') on conflict(workspace_id,digest) do nothing;\n'
(out/'import.sql').write_text(script)
(out/'mapping.json').write_text(json.dumps(maps,ensure_ascii=False,indent=2))
report={'source_checks':checks,'csv_rows':len(raw_csv),'csv_unique_domains':len(csv_rows),'counts':counts,'matched_clients':sum(x['money_client'] is not None for x in maps),'unmatched_clients':[x['domains'] for x in maps if not x['money_client']],'historical_price_sum':sum(r[6] or 0 for r in seed['renovaciones']),'hosting_annual_cost':round(sum(h[6]*(12 if h[5]=='Mensual' else 1) for h in seed['alojamientos']),2),'hashes':hashes}
(out/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
