"""Project plan: public log, private management, CSRF, persistence and conflicts."""
import base64,http.cookiejar,json,os,re,socket,subprocess,tempfile,time,urllib.request,urllib.error,urllib.parse
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
 env={**os.environ,'GD_DB_PATH':temp+'/site.sqlite'}
 subprocess.run(['php','-r',"require 'plan/auth.php'; plan_account_db()->prepare('UPDATE plan_users SET username=?,password_hash=? WHERE id=1')->execute(['plan-test',password_hash('test-password-only',PASSWORD_DEFAULT)]);"],cwd=root,env=env,check=True,stdout=subprocess.DEVNULL)
 with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 server=subprocess.Popen(['php','-d','session.save_path='+temp,'-S',f'127.0.0.1:{port}','-t',str(root)],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 jar=http.cookiejar.CookieJar();client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar));base=f'http://127.0.0.1:{port}'
 def req(path,data=None,token=None,form=False):
  headers={};body=None
  if data is not None:
   if form:
    body=urllib.parse.urlencode(data).encode();headers['Content-Type']='application/x-www-form-urlencoded'
   else:body=json.dumps(data).encode();headers['Content-Type']='application/json'
  if token:headers['X-CSRF-Token']=token
  try:r=client.open(urllib.request.Request(base+path,data=body,headers=headers))
  except urllib.error.HTTPError as e:r=e
  text=r.read().decode();return r.status,text,r.headers
 try:
  for _ in range(100):
   try:status,html,headers=req('/plan/');break
   except OSError:time.sleep(.05)
  assert status==200 and 'id="projects"' in html and 'data-admin="0"' in html
  assert 'name="username"' not in html and 'Benutzername' not in html
  assert 'no-store' in (headers['Cache-Control'] or '') and 'noindex' in headers['X-Robots-Tag']
  assert req('/plan/api.php')[0]==200 and json.loads(req('/plan/api.php')[1])['projects']==[]
  token=re.search('name="csrf-token" content="([^"]+)"',html)[1]
  status,html,_=req('/plan/',{'action':'login','csrf':token,'password':'wrong'},form=True);assert 'stimmt nicht' in html
  status,html,_=req('/plan/',{'action':'login','csrf':token,'password':'test-password-only'},form=True);assert 'data-admin="1"' in html
  assert req('/plan/api.php',{'action':'save'})[0]==403
  project=dict(title='<script>private idea</script>',category='Apps & Tools',status='Idee',started_on='2026-12-06',date_kind='Erstmals besprochen',description='private description',next_step='next',url='https://example.com')
  assert req('/plan/api.php',{'action':'save',**project},token)[0]==200
  items=json.loads(req('/plan/api.php')[1])['projects'];assert len(items)==1;p=items[0]
  assert req('/plan/api.php',{'action':'note','project_id':p['id'],'body':'Eine datierte Notiz'},token)[0]==200
  assert req('/plan/api.php',{'action':'save',**p,'title':'old version'},token)[0]==409
  p=json.loads(req('/plan/api.php')[1])['projects'][0];assert p['notes'][0]['body']=='Eine datierte Notiz';assert re.fullmatch(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z',p['notes'][0]['created_at'])
  assert req('/plan/api.php',{'action':'save',**p,'url':'javascript:alert(1)'},token)[0]==422
  assert req('/plan/api.php',{'action':'save',**p,'started_on':'2026-02-31'},token)[0]==422
  assert req('/plan/api.php',{'action':'save',**p,'title':'Updated'},token)[0]==200
  assert req('/plan/api.php',{'action':'note','project_id':'missing','body':'x'},token)[0]==404
  # Task lifecycle, optimistic conflicts, validation and backup round trip.
  assert req('/plan/api.php',{'action':'task','project_id':p['id'],'title':'Browser prüfen','status':'Offen'},token)[0]==200
  p=json.loads(req('/plan/api.php')[1])['projects'][0];task=p['tasks'][0]
  assert task['title']=='Browser prüfen' and task['status']=='Offen'
  assert req('/plan/api.php',{'action':'task',**task,'status':'In Bearbeitung'},token)[0]==200
  assert req('/plan/api.php',{'action':'task',**task,'status':'Erledigt'},token)[0]==409
  p=json.loads(req('/plan/api.php')[1])['projects'][0];task=p['tasks'][0]
  assert req('/plan/api.php',{'action':'task',**task,'status':'Erledigt'},token)[0]==200
  p=json.loads(req('/plan/api.php')[1])['projects'][0];assert p['tasks'][0]['status']=='Erledigt'
  assert req('/plan/api.php',{'action':'task','project_id':'missing','title':'x'},token)[0]==404
  assert req('/plan/api.php',{'action':'task','project_id':p['id'],'title':'x','status':'falsch'},token)[0]==422
  assert req('/plan/api.php',{'action':'task','project_id':p['id'],'title':''},token)[0]==422

  # Image bytes stay behind the plan session and upload updates project activity.
  png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6BzsAAAAASUVORK5CYII=')
  def upload_image(content,csrf_token):
   boundary='plan-test-boundary'
   body=(f'--{boundary}\r\nContent-Disposition: form-data; name="project_id"\r\n\r\n{p["id"]}\r\n'
         f'--{boundary}\r\nContent-Disposition: form-data; name="caption"\r\n\r\nTestbild\r\n'
         f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="concept.png"\r\n'
         'Content-Type: image/png\r\n\r\n').encode()+content+f'\r\n--{boundary}--\r\n'.encode()
   request=urllib.request.Request(base+'/plan/image.php',data=body,headers={'Content-Type':'multipart/form-data; boundary='+boundary,'X-CSRF-Token':csrf_token})
   try:
    with client.open(request) as response: return response.status,json.load(response)
   except urllib.error.HTTPError as error: return error.code,json.load(error)
  assert upload_image(png,'invalid')[0]==403
  assert upload_image(b'<svg></svg>',token)[0]==422
  status,image=upload_image(png,token);assert status==200
  image_path='/plan/image.php?id='+image['id']
  with client.open(base+image_path) as response:
   assert response.headers['Content-Type']=='image/png' and 'no-store' in response.headers['Cache-Control']
   assert response.read()==png
  updated=json.loads(req('/plan/api.php')[1])['projects'][0]
  assert updated['version']==p['version']+1
  assert updated['images'][0]['caption']=='Testbild' and 'content' not in updated['images'][0]

  p={**p,'title':'Importierte Kopie'}
  response=json.loads(req('/plan/api.php',{'action':'import','projects':[p]},token)[1]);assert response['added']==1
  imported=json.loads(req('/plan/api.php')[1])['projects'];assert all(x['tasks'][0]['status']=='Erledigt' for x in imported)
  response=json.loads(req('/plan/api.php',{'action':'import','projects':[p]},token)[1]);assert response['added']==0
  assert req('/plan/api.php',{'action':'password','current_password':'wrong','new_password':'new-test-password-only'},token)[0]==403
  assert req('/plan/api.php',{'action':'password','current_password':'test-password-only','new_password':'new-test-password-only'},token)[0]==200
  assert req('/plan/api.php')[0]==200
  assert req('/plan/api.php',{'action':'logout'},token)[0]==200
  assert req('/plan/api.php')[0]==200
  assert req(image_path)[0]==401
  _,html,_=req('/plan/')
  token=re.search('name="csrf-token" content="([^"]+)"',html)[1]
  public=json.loads(req('/plan/api.php')[1])['projects']; assert len(public)==2
  public_project=next(x for x in public if x['title']=='Updated')
  assert all(public_project[k]=='' for k in ('description','next_step','url'))
  assert all(public_project[k]==[] for k in ('notes','tasks','images')) and 'version' not in public_project
  assert any(log['source']=='system' for log in public_project['logs'])
  assert req('/plan/api.php',{'action':'save',**project},token)[0]==401
  assert req('/plan/api.php',{'action':'note','project_id':public_project['id'],'body':'private'},token)[0]==401
  assert req('/plan/api.php',{'action':'log','project_id':public_project['id'],'body':'Test ohne Login'})[0]==403
  assert req('/plan/api.php',{'action':'log','project_id':public_project['id'],'body':'Test ohne Login'},token)[0]==200
  public_project=next(x for x in json.loads(req('/plan/api.php')[1])['projects'] if x['title']=='Updated')
  assert public_project['logs'][0]['source']=='public' and public_project['logs'][0]['body']=='Test ohne Login'
  for n in range(9): assert req('/plan/api.php',{'action':'log','project_id':public_project['id'],'body':f'Test {n}'},token)[0]==200
  assert req('/plan/api.php',{'action':'log','project_id':public_project['id'],'body':'Rate limit'},token)[0]==429
  _,html,_=req('/plan/',{'action':'login','csrf':token,'password':'new-test-password-only'},form=True);assert 'data-admin="1"' in html
  # The separate plan login must not authorize the website admin.
  _,admin,_=req('/admin/');assert 'Admin Login' in admin
  print('PASS: public activity log, private management, rate limit, CSRF, persistence, conflicts, private images, import and login')
 finally:server.terminate();server.wait()
