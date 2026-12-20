import {retryLogic} from './utils/retryLogic';
import type { RawPatient } from './types';

async function fetchAllData(url:string,options:RequestInit,config:{maxRetries:number,baseDelay:number,maxDelay:number,maxTimeOut:number,limit:number,maxPages:number}={
    maxRetries: 5,
    baseDelay: 500,
    maxDelay: 30000,
    maxTimeOut: 10000,
    limit: 5,
    maxPages: 10
}):Promise<RawPatient[]>{
    
const {limit,maxPages} = config;
const all: RawPatient[] = [];

for(let page = 1; page <= maxPages; page++){
    const urlObj = new URL(url);
    urlObj.searchParams.set('limit', limit.toString());
    urlObj.searchParams.set('page', page.toString());
    
    let result = null;
    for (let attempt = 0; attempt <= config.maxRetries && !result; attempt++) {
        const res = await retryLogic(urlObj.toString(),options,config);
        const body = await res.json().catch(() => null);
        result = readPage(body);
    }
    if (!result) throw new Error(`Page ${page}: no patient array after ${config.maxRetries + 1} tries`);
    all.push(...result.records);

    if (!result.hasNext) return all;

}
  throw new Error(`Stopped after ${maxPages} pages`);

}

// The API answers in two shapes:
//   { data: [...], pagination: { hasNext } }
//   { patients: [...], current_page, per_page, total_records }
function readPage(body: any): { records: RawPatient[]; hasNext: boolean } | null {
    if (Array.isArray(body?.data)) {
        return { records: body.data, hasNext: Boolean(body.pagination?.hasNext) };
    }
    if (Array.isArray(body?.patients)) {
        const { current_page, per_page, total_records } = body;
        const hasNext = [current_page, per_page, total_records].every(Number.isFinite)
            ? current_page * per_page < total_records
            : body.patients.length > 0;   
        return { records: body.patients, hasNext };
    }
    return null;  
}

export {fetchAllData};