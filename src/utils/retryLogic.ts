const sleep = (ms:number) => new Promise(resolve => setTimeout(resolve,ms));

function tryAfterMs(header:string | null){
      if (!header) return null;
      const seconds = Number(header);
      if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
      const date = Date.parse(header);
      return isNaN(date) ? null : Math.max(0, date - Date.now());
}

async function retryLogic(url:string,options:RequestInit,config:{maxRetries:number,baseDelay:number,maxDelay:number,maxTimeOut:number}={
    maxRetries: 5,
    baseDelay: 500,
    maxDelay: 30000,
    maxTimeOut: 10000
}):Promise<Response>{

   const {maxRetries,baseDelay,maxDelay,maxTimeOut} = config;

   for(let attampt = 0; ; attampt++){
    let res= null;
    let err;
    
    try{
      res = await fetch(url,{...options,signal:AbortSignal.timeout(maxTimeOut)});
    }catch(e){     
      err = e;
    }
    if(res?.ok) return res;
    
    const retryAble = res !== null && (!res.ok && res.status >= 500 || res.status === 429);
    if(!retryAble || attampt >= maxRetries){
      throw err ?? new Error(`Request failed with HTTP ${res?.status} after ${attampt + 1} tries: ${url}`);
    }

    let backoff = Math.min(baseDelay * 2 ** attampt, maxDelay);
    let retryAfter = tryAfterMs(res?.headers.get('Retry-After') ?? null);
    if (retryAfter === null && res?.status === 429) {
      const body = await res.json().catch(() => null);
      retryAfter = tryAfterMs(body?.retry_after != null ? String(body.retry_after) : null);
    }
    const jitter = Math.random() * backoff;
    const retryMs = retryAfter !== null ? retryAfter : backoff + jitter;
    await sleep((retryMs?? 0));
}

}

export {retryLogic};