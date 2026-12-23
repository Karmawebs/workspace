from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1280,'height':800})
 page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:5187/preview.html');page.get_by_role('button',name='+ Nuevo sorteo').click()
 page.get_by_label('URL de la publicación de Instagram').fill('https://www.instagram.com/p/DhAUreACOmR/?img_index=1')
 page.get_by_label('Nombre del sorteo (opcional)').fill('Sorteo 001 · Karma')
 page.locator('input[type=file]').set_input_files(str(Path('../output/sorteo001/Sorteo_Karma_001_comentarios_y_fotos.csv').resolve()))
 page.get_by_text('204',exact=True).wait_for();page.get_by_role('button',name='Listo').click();page.get_by_text('¿Estás listo?').wait_for()
 page.get_by_role('button',name='Empezar sorteo').click();page.locator('.kg-count').wait_for();assert page.locator('.kg-count').inner_text()=='10'
 page.locator('.kg-winner').wait_for(timeout=15000);winner=page.locator('.kg-winner strong').inner_text();page.screenshot(path='/tmp/giveaway-desktop.png')
 page.get_by_role('button',name='Salir de reproducción').click();page.get_by_role('button',name='Repetir animación').wait_for()
 page.set_viewport_size({'width':390,'height':844});page.reload();page.get_by_role('button',name='Repetir animación').click();page.locator('.kg-count').wait_for();page.screenshot(path='/tmp/giveaway-mobile.png');page.locator('.kg-winner').wait_for(timeout=15000);assert page.locator('.kg-winner strong').inner_text()==winner
 assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert not errors,errors
 print('PASS desktop actual CSV upload, count 204 valid comments, countdown 10→1, replay same winner on mobile after reload, no JS errors.')
 b.close()
