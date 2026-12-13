import { pipeline, TextStreamer, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js';

env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
let generator;
self.onmessage = async ({ data }) => {
  try {
    generator ??= await pipeline('text-generation', 'onnx-community/SmolLM2-135M-Instruct-ONNX', {
      device: 'wasm', dtype: 'int8',
      progress_callback(event) {
        if (event.status === 'progress' && event.file.endsWith('.onnx')) {
          self.postMessage({ status: 'Downloading model · ' + Math.round(event.progress) + '%' });
        }
      }
    });
    self.postMessage({ status: 'Mira is thinking…' });
    const streamer = new TextStreamer(generator.tokenizer, {
      skip_prompt: true, skip_special_tokens: true,
      callback_function: chunk => self.postMessage({ chunk })
    });
    const messages = data.slice();
    const instruction = {role:'system',content:'You are Mira, a friendly assistant. Answer clearly and briefly in English.'};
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
