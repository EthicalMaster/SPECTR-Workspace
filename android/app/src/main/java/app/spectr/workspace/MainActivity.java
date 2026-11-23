package app.spectr.workspace;

import android.app.*;
import android.os.Bundle;
import android.content.*;
import android.net.Uri;
import android.graphics.Color;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.util.Collections;

public class MainActivity extends Activity {
 private WebView web;
 private OfflineVoice nativeVoice;
 private String origin="";
 private boolean offline=false;
 private ValueCallback<Uri[]> upload;
 private static final String DEFAULT_ORIGIN="";
 private static final String LOCAL="https://appassets.androidplatform.net";
 @Override public void onCreate(Bundle saved){super.onCreate(saved);nativeVoice=new OfflineVoice(this);origin=getPreferences(0).getString("server",DEFAULT_ORIGIN);if(validServer(Uri.parse(origin)))open(origin,false);else home();}
 private Button button(String title, LinearLayout box, Runnable action){Button b=new Button(this);b.setText(title);box.addView(b);b.setOnClickListener(v->action.run());return b;}
 private void dispose(){if(nativeVoice!=null)nativeVoice.stop();if(web!=null){web.stopLoading();web.destroy();web=null;}if(upload!=null){upload.onReceiveValue(null);upload=null;}}
 private void home(){dispose();LinearLayout box=new LinearLayout(this);box.setOrientation(1);box.setPadding(32,48,32,24);box.setBackgroundColor(Color.rgb(20,20,20));TextView title=new TextView(this);title.setText("SPECTR\nYour workspace, with you.");title.setTextSize(26);title.setTextColor(Color.WHITE);box.addView(title);
 TextView note=new TextView(this);note.setText("Connect to your hosted workspace for AI. Bella, Onyx and offline games run on this phone. First voice playback prepares the bundled model and needs extra storage.");note.setTextColor(Color.LTGRAY);note.setPadding(0,24,0,24);box.addView(note);
 EditText address=new EditText(this);address.setSingleLine(true);address.setTextColor(Color.WHITE);address.setHintTextColor(Color.GRAY);address.setHint("https://your-server or http://192.168.1.10:3000");address.setInputType(17);address.setText(getPreferences(0).getString("server",DEFAULT_ORIGIN));box.addView(address);
 button("Connect to workspace",box,()->{String value=address.getText().toString().trim();Uri u=Uri.parse(value);if(!validServer(u)){new AlertDialog.Builder(this).setMessage("Use an HTTPS server URL or an HTTP private IPv4 address on your Wi-Fi. Do not include a password, path or query.").setPositiveButton("OK",null).show();return;}Runnable connect=()->{origin=value.replaceAll("/+$","");getPreferences(0).edit().putString("server",origin).apply();open(origin,false);};if("http".equals(u.getScheme()))new AlertDialog.Builder(this).setTitle("Local Wi-Fi connection").setMessage("HTTP is not encrypted. Use only your trusted Wi-Fi; HTTPS is recommended for remote access.").setPositiveButton("Connect",(d,w)->connect.run()).setNegativeButton("Cancel",null).show();else connect.run();});
 button("Play offline games",box,()->open(LOCAL+"/assets/index.html",true));
 TextView voiceNote=new TextView(this);voiceNote.setText("Offline voice · Bella / Onyx · first use prepares model");voiceNote.setTextColor(Color.LTGRAY);box.addView(voiceNote);
 for(String name:new String[]{"Bella","Onyx"}) button("Test "+name+" offline",box,()->nativeVoice.speak("Your workspace is ready. What would you like to work on today?",name.equals("Bella")?"af_bella":"am_onyx",status->{runOnUiThread(()->voiceNote.setText(status.equals("starting")?"Preparing voice…":status.equals("speaking")?"Speaking…":status.equals("done")?"Ready · audio generated on this phone":"Voice failed · check storage and try again"));return kotlin.Unit.INSTANCE;}));
 button("Stop voice",box,()->{nativeVoice.stop();voiceNote.setText("Voice stopped");});button("Clear connection, sessions & game saves",box,()->new AlertDialog.Builder(this).setTitle("Clear app data?").setMessage("This removes the saved server, login sessions and offline game progress on this phone.").setNegativeButton("Cancel",null).setPositiveButton("Clear",(dialog,which)->{getPreferences(0).edit().clear().apply();CookieManager.getInstance().removeAllCookies(null);WebStorage.getInstance().deleteAllData();home();}).show());ScrollView scroll=new ScrollView(this);scroll.addView(box);setContentView(scroll);}
 private boolean validServer(Uri u){if(u.getHost()==null||u.getUserInfo()!=null||u.getQuery()!=null||u.getFragment()!=null||!(u.getPath()==null||u.getPath().isEmpty()||u.getPath().equals("/")))return false;if("https".equals(u.getScheme()))return !u.getHost().equals("appassets.androidplatform.net");if(!"http".equals(u.getScheme()))return false;String[] parts=u.getHost().split("\\.");if(parts.length!=4)return false;int[] n=new int[4];try{for(int i=0;i<4;i++){n[i]=Integer.parseInt(parts[i]);if(n[i]<0||n[i]>255)return false;}}catch(Exception e){return false;}return n[0]==10||n[0]==192&&n[1]==168||n[0]==172&&n[1]>=16&&n[1]<=31;}
 private boolean sameOrigin(Uri u){Uri o=Uri.parse(offline?LOCAL:origin);return o.getScheme().equals(u.getScheme())&&o.getHost().equals(u.getHost())&&o.getPort()==u.getPort();}
 private void open(String url,boolean local){dispose();offline=local;LinearLayout box=new LinearLayout(this);box.setOrientation(1);button("SPECTR · App settings & offline games",box,this::home);web=new WebView(this);box.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(box);
 WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
 WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).addPathHandler("/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
 if(!local && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
 WebViewCompat.addWebMessageListener(web,"SpectrVoice",Collections.singleton(origin),(view,message,source,isMainFrame,reply)->{
  if(!isMainFrame || !sameOrigin(source)) return;
  try {
   JSONObject data=new JSONObject(message.getData());
   String command=data.optString("command"), id=data.optString("id");
   if(id.length()>80) return;
   if(command.equals("stop")){nativeVoice.stop();return;}
   String text=data.optString("text"), selected=data.optString("voice");
   if(!command.equals("speak") || text.isBlank() || text.length()>240 || !(selected.equals("af_bella")||selected.equals("am_onyx"))) return;
   nativeVoice.speak(text,selected,status->{runOnUiThread(()->{
    if(web!=view) return;
    try {JSONObject result=new JSONObject();result.put("id",id);result.put("state",status);reply.postMessage(result.toString());}catch(Exception ignored){}
   });return kotlin.Unit.INSTANCE;});
  }catch(Exception ignored){}
 });
 }
 web.setWebViewClient(new WebViewClient(){
 @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){nativeVoice.stop();}
 @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){return offline?loader.shouldInterceptRequest(r.getUrl()):null;}
 @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if(sameOrigin(u))return false;if(r.isForMainFrame()&&("https".equals(u.getScheme())||"http".equals(u.getScheme()))){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
 @Override public void onReceivedError(WebView v,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())new AlertDialog.Builder(MainActivity.this).setTitle("Connection unavailable").setMessage("Check that SPECTR is running and your phone can reach its server. Offline games remain available.").setPositiveButton("Connection settings",(d,w)->home()).setNegativeButton("Retry",(d,w)->v.reload()).show();}
 });
 web.setWebChromeClient(new WebChromeClient(){@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> result,FileChooserParams params){if(upload!=null)upload.onReceiveValue(null);upload=result;try{Intent intent=params.createIntent();startActivityForResult(intent,42);return true;}catch(Exception e){upload=null;result.onReceiveValue(null);return true;}}});web.loadUrl(url);}
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==42&&upload!=null){upload.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));upload=null;}}
 @Override public void onBackPressed(){if(web!=null&&web.canGoBack())web.goBack();else home();}
 @Override protected void onDestroy(){dispose();nativeVoice.close();super.onDestroy();}
}
