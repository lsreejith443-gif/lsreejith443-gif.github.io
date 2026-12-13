const modelId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const voice = 'af_heart';
let loading;

function loadVoice() {
  loading ??= import('https://esm.sh/kokoro-js@1.2.1?bundle&target=es2022&deps=@huggingface/transformers@3.7.2')
    .then(({KokoroTTS}) => KokoroTTS.from_pretrained(modelId, {device:'wasm', dtype:'q8'}))
    .catch(error => { loading = null; throw error; });
  return loading;
}

self.onmessage = async ({data}) => {
  try {
    const tts = await loadVoice();
    if (data.prepare) return;
    const {audio, sampling_rate} = await tts.generate(data.text, {voice});
    self.postMessage({id:data.id, audio, sampleRate:sampling_rate}, [audio.buffer]);
  } catch (error) {
    if (!data.prepare) self.postMessage({id:data.id, error:String(error)});
  }
};
