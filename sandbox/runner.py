import sys,json,os,io,contextlib,base64,stat
payload=json.load(sys.stdin)
sys.stdin=io.StringIO(payload.get("stdin", ""))
for f in payload.get('files',[]):
 os.makedirs(os.path.dirname('/work/'+f['path']),exist_ok=True)
 with open('/work/'+f['path'],'w',encoding='utf-8',newline='') as out:out.write(f['content'])
class Log(io.TextIOBase):
 def __init__(self):self.text=''
 def write(self,s):self.text=(self.text+s)[:12000];return len(s)
 def flush(self):pass
logs=Log();error=None
try:
 if payload.get('runtime') in ('c','cpp'):
  import subprocess
  cpp=payload['runtime']=='cpp'
  source='/build/main.'+('cpp' if cpp else 'c')
  with open(source,'w') as f:f.write(payload['code'])
  with open('/tmp/diagnostics','w+b') as output:
   proc=subprocess.run(['g++' if cpp else 'gcc','-std=c++17' if cpp else '-std=c17','-I/work',source,'-o','/build/program'],stdout=output,stderr=subprocess.STDOUT,timeout=8)
   if proc.returncode:
    output.seek(0);error=output.read(2000).decode(errors='replace') or 'Compilation failed'
   else:
    output.seek(0);output.truncate()
    proc=subprocess.run(['/build/program'],input=payload.get('stdin','').encode(),stdout=output,stderr=subprocess.STDOUT,timeout=5)
    output.seek(0);logs.write(output.read(12000).decode(errors='replace'))
    if proc.returncode:error='Program exited with status '+str(proc.returncode)
 else:
  with contextlib.redirect_stdout(logs),contextlib.redirect_stderr(logs):
   finish=None
   if payload.get('runtime')=='science':
    import atexit,runpy,select,subprocess,tkinter
    # Each container runs one program. Desktop imports alone do not require X.
    original_tk_init=tkinter.Tk.__init__
    def start_tk(self,*args,**kwargs):
     read_fd,write_fd=os.pipe()
     try:
      with tempfile.TemporaryFile() as diagnostics:
       server=subprocess.Popen(['Xvfb','-displayfd',str(write_fd),'-screen','0','900x700x24','-nolisten','tcp'],
                               pass_fds=(write_fd,),stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=diagnostics)
       atexit.register(server.terminate)
       os.close(write_fd)
       write_fd=None
       ready=select.select([read_fd],[],[],5)[0]
       display=os.read(read_fd,32).strip() if ready else b''
       if not display.isdigit():
        server.terminate()
        diagnostics.seek(0)
        raise RuntimeError('Virtual graphics display failed to start: '+(diagnostics.read(500).decode(errors='replace') or 'readiness timed out'))
       os.environ['DISPLAY']=':'+display.decode('ascii')
     finally:
      os.close(read_fd)
      if write_fd is not None:os.close(write_fd)
     tkinter.Tk.__init__=original_tk_init
     original_tk_init(self,*args,**kwargs)
    import tempfile
    tkinter.Tk.__init__=start_tk
    os.environ['MPLBACKEND']='Agg'
    finish=runpy.run_path('/opt/science.py')['setup']()
   exec(compile(payload['code'],'sandbox.py','exec'),{'__name__':'__main__'})
   if finish:finish()
except BaseException as e:error=type(e).__name__+': '+str(e)[:2000]
artifacts=[];total=0
for root,dirs,names in os.walk('/work',followlinks=False):
 dirs[:]=[d for d in dirs if not os.path.islink(os.path.join(root,d))]
 for name in names:
  p=os.path.join(root,name);s=os.lstat(p)
  if not stat.S_ISREG(s.st_mode) or s.st_size>100000 or len(artifacts)>=20 or total+s.st_size>500000:continue
  rel=os.path.relpath(p,'/work').replace(os.sep,'/')
  with open(p,'rb') as f:data=f.read(100001)
  if any(x['path']==rel and x['content'].encode('utf-8')==data for x in payload.get('files',[])):continue
  total+=len(data);artifacts.append({'path':rel,'base64':base64.b64encode(data).decode()})
print('\nSPECTR_SANDBOX_RESULT='+json.dumps({'stdout':logs.text,'error':error,'artifacts':artifacts}))
