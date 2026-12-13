import { pipeline, TextStreamer, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let loading;
function loadModel(){
  loading ??= pipeline('text-generation', 'onnx-community/SmolLM2-135M-Instruct-ONNX', {
    device:'wasm', dtype:'int8'
  }).catch(error => { loading = null; throw error; });
  return loading;
}

function identityAnswer(text){
  const question = text.toLowerCase().trim().replace(/[’']/g,"'").replace(/[.,!?]+$/g,'').trim();
  if (/^(?:who are you|what are you|what(?:'s| is) your name)$/.test(question)){
    return "I'm Mritha, an AI voice assistant. I can chat with you here.";
  }
  if (/^(?:(?:are you|you are|you're|youre|can you be) (?:really )?(?:(?:a|an|the) )?(?:flying )?(?:bird|parrot|eagle|animal|human|person)(?:,? (?:right|aren't you))?|(?:can|do) you fly)$/.test(question)){
    return "I'm Mritha, an AI voice assistant. I don't have a physical body or the ability to fly.";
  }
}

self.onmessage = async ({ data }) => {
  if (data.type === 'prepare') {
    try { await loadModel(); } catch { /* A later message retries. */ }
    return;
  }
  try {
    const grounded = identityAnswer(data.at(-1).content);
    if (grounded) { self.postMessage({answer:grounded}); return; }
    const generator = await loadModel();
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true, skip_special_tokens: true,
      callback_function: chunk => self.postMessage({ chunk })
    });
    const messages = data.slice();
    const instruction = {role:'system',content:'You are Mritha, an AI voice assistant in a web browser. You have no physical body, senses, or personal experiences. Correct mistaken premises about yourself politely. Give concise factual answers. If unsure, say so. When writing fiction, distinguish the fictional character from yourself.'};
    const tokens = () => generator.tokenizer.apply_chat_template([instruction,...messages], { tokenize:true, add_generation_prompt:true, return_tensor:false }).length;
    while (messages.length > 1 && tokens() > 1750) messages.splice(0,2);
    if (tokens() > 1750) throw Error('Please shorten your message.');
    const [result] = await generator([instruction,...messages], { max_new_tokens:160, do_sample:false, repetition_penalty:1.1, streamer });
    const answer = result.generated_text.at(-1).content.trim();
    if (!answer) throw Error('The model returned an empty reply. Try rephrasing.');
    self.postMessage({answer});
  } catch (error) {
    self.postMessage({error: error.message || 'Model unavailable'});
  }
};
