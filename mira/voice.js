const modelId = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const voice = 'af_heart';
let loading;

function loadVoice() {
  loading ??= import('https://esm.sh/kokoro-js@1.2.1?bundle&target=es2022&deps=@huggingface/transformers@3.7.2')
    .then(({KokoroTTS}) => KokoroTTS.from_pretrained(modelId, {device:'wasm', dtype:'q8'}))
    .catch(error => { loading = null; throw error; });
  return loading;
}

function speechChunks(text) {
  const limit = 240;
  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > limit) {
    const boundary = remaining.lastIndexOf(' ', limit);
    const end = boundary > 0 ? boundary : limit;
    chunks.push(remaining.slice(0, end));
    remaining = remaining.slice(end).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

self.onmessage = async ({data}) => {
  try {
    const tts = await loadVoice();
    if (data.prepare) return;
    const parts = [];
    for (const text of speechChunks(data.text)) {
      parts.push(await tts.generate(text, {voice}));
    }
    const sampleRate = parts[0].sampling_rate;
    const pause = Math.round(sampleRate * 0.12);
    const size = parts.reduce((sum, part) => sum + part.audio.length, pause * (parts.length - 1));
    const audio = new Float32Array(size);
    let offset = 0;
    for (const part of parts) {
      audio.set(part.audio, offset);
      offset += part.audio.length + pause;
    }
    self.postMessage({id:data.id, audio, sampleRate}, [audio.buffer]);
  } catch (error) {
    if (!data.prepare) self.postMessage({id:data.id, error:String(error)});
  }
};
