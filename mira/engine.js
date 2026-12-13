let loading;
const modelId='onnx-community/Qwen2.5-0.5B-Instruct';
const revision='22942cb7d7ba4cc81bb4673549ca4d4614469b5e';
const adapter=fetch(new URL('./dialogue-adapter.json?v=dialogue1',import.meta.url))
  .then(async response=>{
    if(!response.ok)return [];
    const result=await response.json();
    return result.model===modelId && result.revision===revision && Array.isArray(result.bias) ? result.bias : [];
  })
  .catch(()=>[]);
function loadModel(){
  loading ??= import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js')
    .catch(()=>import('https://unpkg.com/@huggingface/transformers@3.7.2/dist/transformers.min.js'))
    .then(async ({pipeline,env})=>{
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      const generator=await pipeline('text-generation',modelId,{
        device:'wasm',dtype:'int8',revision
      });
      return generator;
    }).catch(error=>{loading=null;throw error;});
  return loading;
}

const sentenceSegments=new Intl.Segmenter('en',{granularity:'sentence'});

function echoWords(text){
  return text.normalize('NFKC').toLowerCase().replace(/’/g,"'")
    .replace(/^\s*(?:you|user|mritha|assistant)\s*:\s*/,'')
    .replace(/\bwhat's\b/g,'what is')
    .replace(/\bi'm\b/g,'i am')
    .replace(/[^\p{L}\p{N}' ]+/gu,' ')
    .replace(/^\s*(?:sure|okay|ok|please)\s+/,'')
    .trim().split(/\s+/).filter(Boolean);
}

function repeatsUser(text, userWords){
  const words=echoWords(text);
  if(!words.length || userWords.length<2)return false;
  if(words.join(' ')===userWords.join(' '))return true;
  // Strip near-verbatim questions only when the sentence adds almost no new words.
  if(userWords.length<6 || !text.trim().endsWith('?'))return false;
  const remaining=[...userWords];
  let overlap=0;
  for(const word of words){
    const index=remaining.indexOf(word);
    if(index>=0){remaining.splice(index,1);overlap++;}
  }
  return words.length-overlap<=1 && overlap/userWords.length>=0.85;
}

function removeEcho(answer, question){
  const userWords=echoWords(question);
  if(repeatsUser(answer,userWords))return '';
  const remaining=Array.from(sentenceSegments.segment(answer),({segment})=>segment)
    .filter(segment=>!repeatsUser(segment,userWords))
    .join('').trim();
  if(remaining!==answer.trim() && /^(?:(?:sure|okay|ok|yes|of course)[.!?,\s]*)+$/i.test(remaining))return '';
  return remaining;
}

self.addEventListener('message', async ({ data }) => {
  if (data.type === 'prepare') {
    try { await loadModel(); } catch { /* A later message retries. */ }
    return;
  }
  try {
    const [generator, weights] = await Promise.all([loadModel(), adapter]);
    const adjustScores = (_, scores) => {
      for (const [token, bias] of weights) scores.data[token] += bias;
      return scores;
    };
    const messages = data.slice(-17).map(message=>({...message,content:message.content.replace(/<\|[^|]*\|>/g,'')}));
    const instruction = {role:'system',content:"You are Mritha, a friendly voice conversation partner. Answer the user's latest message directly in one or two clear sentences. Never copy the user's question as your reply. Never write code, commands, scripts, or pseudocode. Correct clear factual mistakes politely and give a short reason. Ask one clarifying question when details are missing. Admit uncertainty. Keep your identity separate from the user."};
    const examples=[
      {role:'user',content:'Bats are blind, right?'},
      {role:'assistant',content:'Bats can see. Many also use echolocation to find their way in the dark.'},
      {role:'user',content:'It happened again.'},
      {role:'assistant',content:'What happened? I want to make sure I understand.'},
      {role:'user',content:'I am learning piano and my hands feel tired.'},
      {role:'assistant',content:'Learning piano can take a lot of practice. How long have you been playing?'}
    ];
    const dialogue=()=>[instruction,...examples,...messages];
    const tokens = () => generator.tokenizer.apply_chat_template(dialogue(), { tokenize:true, add_generation_prompt:true, return_tensor:false }).length;
    while (messages.length > 1 && tokens() > 1750) messages.splice(messages.length > 3 ? 2 : 0,2);
    if (tokens() > 1750) throw Error('Please shorten your message.');
    const question=messages.at(-1).content;
    const generationOptions={logits_processor:[adjustScores],max_new_tokens:64,do_sample:false,repetition_penalty:1};
    const generateAnswer=async input=>{
      const [result]=await generator(input,generationOptions);
      return removeEcho(result.generated_text.at(-1).content,question);
    };
    let answer=await generateAnswer(dialogue());
    if(!answer){
      const retryInstruction={...instruction,content:instruction.content+" Start with the requested information. For small talk, give a relevant response or ask a specific follow-up. If you cannot answer, say so briefly."};
      answer=await generateAnswer([retryInstruction,...messages.slice(-5)]);
    }
    if(!answer){
      self.postMessage({answer:"I’m having trouble answering that. Could you ask it another way?"});
      return;
    }
    const looksLikeCode=/```|(?:^|\n)\s*(?:def |import |from [\w.]+ import |const [\w$]+\s*=|function [\w$]+\s*\(|SELECT\s+.+\s+FROM\s+|#!\/|<script\b)/i;
    const repeated=/(\b[\w' ]{9,65}[.!?])(?:\s*\1){2}/i;
    const oddAnimalComparison=/\bfish out of water\b|\bare you (?:a|an) (?:fish|bird|dog|cat|animal)\b/i.test(answer)
      && !/\b(?:fish|bird|dog|cat|animal)\b/i.test(question);
    const asksForAgreement=/\b(?:right|correct|is that true|isn't it|aren't they|don't they)\s*[?.!]*$/i.test(question);
    const agreesWithoutChecking=/^(?:yes\b|correct\b|exactly\b|that(?:'s| is) (?:right|correct)\b|you(?:'re| are) right\b)/i.test(answer);
    let safeReply=answer;
    if(oddAnimalComparison){
      safeReply="Could you tell me a little more about that?";
    }else if(looksLikeCode.test(answer)||repeated.test(answer)){
      safeReply="Let's keep it conversational. Could you tell me what you'd like to talk through?";
    }else if(asksForAgreement && agreesWithoutChecking){
      safeReply="I can't verify that from what I know. Where did you hear it?";
    }
    self.postMessage({answer:safeReply});
  } catch (error) {
    self.postMessage({error: error.message || 'Model unavailable'});
  }
});
