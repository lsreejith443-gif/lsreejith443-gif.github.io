let loading;
const adapter = fetch(new URL('./chat-adapter.json?v=chat2',import.meta.url)).then(async response => {
  if(!response.ok) throw Error('Could not load the conversation adapter.');
  return (await response.json()).bias;
});
adapter.catch(()=>{});
function loadModel(){
  loading ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
    .catch(()=>import('https://unpkg.com/@huggingface/transformers@3.7.2/dist/transformers.min.js'))
    .then(async ({pipeline,TextStreamer,env})=>{
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      const generator=await pipeline('text-generation','onnx-community/SmolLM2-135M-Instruct-ONNX',{
        device:'wasm',dtype:'int8'
      });
      return {generator,TextStreamer};
    }).catch(error=>{loading=null;throw error;});
  return loading;
}

self.addEventListener('message', async ({ data }) => {
  if (data.type === 'prepare') {
    try { await loadModel(); } catch { /* A later message retries. */ }
    return;
  }
  try {
    const [{generator,TextStreamer}, weights] = await Promise.all([loadModel(), adapter]);
    const adjustScores = (_, scores) => {
      for (const [token, bias] of weights) scores.data[token] += bias;
      return scores;
    };
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true, skip_special_tokens: true,
      callback_function: chunk => self.postMessage({ chunk })
    });
    const messages = data.slice(-17).map(message=>({...message,content:message.content.replace(/<\|[^|]*\|>/g,'')}));
    const instruction = {role:'system',content:"You are always Mritha, an AI voice assistant. The user's name belongs to the user. Match the user's requested tone: warm, playful, casual, or direct. Keep replies brief and natural. Use details actually stated in this conversation. If a reference is unclear, ask one clarifying question. Say when you do not know. Never invent facts, memories, or live updates. Fiction is fine when clearly framed as fiction. Keep intense abuse and harmful requests out of the conversation."};
    const tokens = () => generator.tokenizer.apply_chat_template([instruction,...messages], { tokenize:true, add_generation_prompt:true, return_tensor:false }).length;
    while (messages.length > 1 && tokens() > 1750) messages.splice(messages.length > 3 ? 2 : 0,2);
    if (tokens() > 1750) throw Error('Please shorten your message.');
    const [result] = await generator([instruction,...messages], { logits_processor:[adjustScores], max_new_tokens:112, do_sample:false, repetition_penalty:1.1, streamer });
    const answer = result.generated_text.at(-1).content.trim();
    if (!answer) throw Error('The model returned an empty reply. Try rephrasing.');
    self.postMessage({answer});
  } catch (error) {
    self.postMessage({error: error.message || 'Model unavailable'});
  }
});

