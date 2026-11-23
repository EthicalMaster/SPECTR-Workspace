// Curated starting points, not an exhaustive inventory or live quota feed.
// Official destinations reviewed 2026-11-05. Exact plan allowances remain unknown.
export const CATEGORIES=['Chat & writing','Coding','Images','Video','Voice & audio','Music','3D','Research','Automation','Documents & data','Design & slides','Local models & APIs','Motion & interaction'];
const rows=[
 ['Motion','Motion & interaction','https://motion.dev/','free','local','Animation library for layout, gestures and scroll-driven interfaces; not a standalone AI generator.','motion animation scroll transitions frontend React design'],
 ['GSAP','Motion & interaction','https://gsap.com/','unknown','local','JavaScript animation library for timelines, scroll and interaction; not an AI model.','motion animation scroll transitions SVG frontend design'],
 ['Jitter','Motion & interaction','https://jitter.video/','unknown','hosted','Browser-based motion design and animation tools.','motion animation graphics video design'],
 ['Spline','3D','https://spline.design/','unknown','hosted','Create interactive 3D scenes for websites and apps with AI tools.','3d motion animation interactive website design'],
 ['ChatGPT','Chat & writing','https://chatgpt.com/','freemium','hosted','Draft, explain, code and analyze supplied files.','chat writing explain coding data analysis','https://chatgpt.com/pricing/'],
 ['Claude','Chat & writing','https://claude.ai/','freemium','hosted','Writing, reasoning and coding assistant.','chat writing documents coding reasoning','https://claude.com/pricing'],
 ['Gemini','Chat & writing','https://gemini.google.com/','freemium','hosted','Multimodal assistant for questions, writing and research.','chat writing images research','https://gemini.google/subscriptions/'],
 ['DeepL','Chat & writing','https://www.deepl.com/en/translator','unknown','hosted','Translate text and documents between supported languages.','translation translate language documents'],
 ['Aider','Coding','https://aider.chat/','free','local','Pair programming from your terminal using a connected model.','coding code python terminal git debug','https://github.com/Aider-AI/aider'],
 ['Continue','Coding','https://www.continue.dev/','free','mixed','Configurable coding assistance with local or remote models.','coding code autocomplete IDE developer','https://github.com/continuedev/continue'],
 ['Cline','Coding','https://cline.bot/','free','mixed','Coding agent with reviewed terminal and file actions.','coding code debug agent IDE','https://github.com/cline/cline'],
 ['Tabby','Coding','https://tabby.tabbyml.com/','free','local','Self-hosted coding assistant.','coding code autocomplete private','https://github.com/TabbyML/tabby'],
 ['Cursor','Coding','https://cursor.com/','freemium','mixed','Editor with integrated AI coding assistance.','coding code IDE debug apps','https://cursor.com/pricing'],
 ['v0','Coding','https://v0.app/','unknown','hosted','Generate and iterate on web applications.','coding website UI frontend design apps'],
 ['Lovable','Coding','https://lovable.dev/','unknown','hosted','Build web applications through a conversational interface.','coding website apps UI frontend'],
 ['ComfyUI','Images','https://www.comfy.org/','free','local','Node-based workflows for supported generative media models.','images image generate editing photo video workflows','https://github.com/Comfy-Org/ComfyUI'],
 ['rembg','Images','https://github.com/danielgatis/rembg','free','local','Remove image backgrounds locally.','images image photo background remove cutout'],
 ['Upscayl','Images','https://upscayl.org/','free','local','Desktop image upscaling with local models.','images image upscale enhance resolution photo','https://github.com/upscayl/upscayl'],
 ['Adobe Firefly','Images','https://www.adobe.com/products/firefly.html','freemium','hosted','Generate and edit creative media with Adobe AI tools.','images image generate editing photo design video'],
 ['Midjourney','Images','https://www.midjourney.com/','paid','hosted','Generate visual concepts and imagery.','images image art design illustration generate','https://docs.midjourney.com/hc/en-us/articles/27870484040333-Comparing-Midjourney-Plans'],
 ['Runway','Video','https://runway.com/','trial','hosted','AI video generation and creative editing.','video animation motion generate editing','https://runway.com/pricing'],
 ['Wan2.1','Video','https://github.com/Wan-Video/Wan2.1','free','local','Open video generation models and inference code.','video animation generate image motion'],
 ['Descript','Video','https://www.descript.com/','freemium','hosted','Edit audio and video through transcripts.','video audio podcast transcription editing captions','https://www.descript.com/pricing'],
 ['Whisper','Voice & audio','https://github.com/openai/whisper','free','local','Speech recognition and audio transcription.','voice audio speech transcription transcribe subtitles captions'],
 ['Kokoro','Voice & audio','https://github.com/hexgrad/kokoro','free','local','Compact text-to-speech model and inference library.','voice audio speech TTS narration speak Bella Onyx'],
 ['ElevenLabs','Voice & audio','https://elevenlabs.io/','freemium','hosted','Speech generation, voice tools and audio services.','voice audio speech TTS narration dubbing','https://elevenlabs.io/pricing'],
 ['AudioCraft','Music','https://github.com/facebookresearch/audiocraft','free','local','Research library for generating music and audio.','music audio song sound generate'],
 ['Suno','Music','https://suno.com/','unknown','hosted','Generate songs from text descriptions.','music audio song singing generate'],
 ['TRELLIS','3D','https://github.com/microsoft/TRELLIS','free','local','Generate 3D assets using structured 3D representations.','3d mesh model assets image generate'],
 ['Elicit','Research','https://elicit.com/','unknown','hosted','Find and analyze scientific research.','research papers literature academic evidence'],
 ['STORM','Research','https://github.com/stanford-oval/storm','free','local','Research a topic and generate a report with citations.','research reports citations web search writing'],
 ['Hugging Face Spaces','Research','https://huggingface.co/spaces','freemium','hosted','Discover community demos across many AI tasks.','research models demos images video audio coding 3d'],
 ['n8n','Automation','https://n8n.io/','free','mixed','Connect services and AI steps in visual workflows.','automation workflows agent integration tasks','https://github.com/n8n-io/n8n'],
 ['Dify','Automation','https://dify.ai/','free','mixed','Build AI applications, retrieval pipelines and agents.','automation agent RAG knowledge workflows','https://github.com/langgenius/dify'],
 ['Langflow','Automation','https://www.langflow.org/','free','local','Visually build model workflows and agents.','automation agent workflows RAG','https://github.com/langflow-ai/langflow'],
 ['PaddleOCR','Documents & data','https://github.com/PaddlePaddle/PaddleOCR','free','local','Extract text and structure from images and documents.','documents data OCR scan extract PDF images'],
 ['Docling','Documents & data','https://github.com/docling-project/docling','free','local','Convert documents into structured formats for AI workflows.','documents data PDF tables extract convert RAG'],
 ['JupyterLab','Documents & data','https://jupyter.org/','free','local','Notebook environment for Python, analysis and machine learning; not an AI assistant by itself.','data analysis python notebooks charts machine learning','https://github.com/jupyterlab/jupyterlab'],
 ['Canva','Design & slides','https://www.canva.com/','freemium','hosted','Design presentations, graphics and documents with optional AI tools.','design slides presentation poster graphics video','https://www.canva.com/pricing/'],
 ['Gamma','Design & slides','https://gamma.app/','unknown','hosted','Create presentations, documents and web pages with AI.','design slides presentation documents website'],
 ['Ollama','Local models & APIs','https://ollama.com/','free','local','Run compatible language models on your own machine.','local offline models chat API inference','https://github.com/ollama/ollama'],
 ['llama.cpp','Local models & APIs','https://github.com/ggml-org/llama.cpp','free','local','Run language model inference with CPU and GPU support.','local offline models inference API GGUF'],
 ['Open WebUI','Local models & APIs','https://openwebui.com/','free','local','Self-hosted chat interface for compatible model backends.','local chat interface RAG models','https://github.com/open-webui/open-webui'],
 ['Groq','Local models & APIs','https://console.groq.com/','freemium','api','Hosted inference API for supported models.','API models inference coding speech','https://console.groq.com/docs/overview'],
 ['OpenRouter','Local models & APIs','https://openrouter.ai/','unknown','api','Access models from multiple providers through one API.','API router models inference fallback']
];
export const TOOL_CATALOG=rows.map(([title,category,url,pricing,deployment,description,tasks,source=url])=>({
 id:'catalog-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'),title,category,url,pricing,deployment,description,tasks:category+' '+tasks,
 source,repository:source.startsWith('https://github.com/')?source:'',logo:source.startsWith('https://github.com/')?`https://github.com/${source.split('/')[3]}.png?size=80`:new URL('/favicon.ico',url).href,
 limits:pricing==='free'?'Free software/self-hosted edition. Hardware, hosting and connected APIs may cost money; check license and model terms.':pricing==='trial'?'Starter credits may be one-time. Check the official plan before relying on continued free use.':pricing==='paid'?'Subscription required. Review current plans, usage limits and commercial terms.':pricing==='unknown'?'Current pricing and free allowances have not been verified. Check the official source.':'Free access is limited; paid upgrades exist. Exact current allowances have not been verified.',
 hardware:deployment==='local'||deployment==='mixed'?'Setup required; model size determines RAM/VRAM needs. Check the installation guide.':'Browser or API client; internet access required.',
 privacy:deployment==='local'?'Can use local processing with appropriate models. Remote APIs or integrations send data outside your device.':'Service processes submitted data; review its privacy and retention settings.',exports:'',verifiedAt:'',notes:'Curated starter entry. Official destination reviewed 2026-11-05; not an end-to-end test or a pricing/quality certification.'
}));
export function seedCatalog(state){
 if(state.toolCatalogVersion===1)return state;
 const existing=state.aiDirectory||[];
 const normalized=url=>String(url||'').replace(/\/$/,'').toLowerCase();
 const additions=TOOL_CATALOG.filter(t=>!existing.some(x=>x.id===t.id||x.title.toLowerCase()===t.title.toLowerCase()||normalized(x.url)===normalized(t.url)));
 state.aiDirectory=[...existing,...structuredClone(additions).slice(0,Math.max(0,500-existing.length))];state.toolCatalogVersion=1;return state;
}
