const token = () => sessionStorage.getItem('ds_access_token');
async function api(path, options={}) {
  const headers = {'Content-Type':'application/json', ...(options.headers||{})};
  if(token()) headers.Authorization=`Bearer ${token()}`;
  const res=await fetch(`/api${path}`,{...options,headers});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||`Server merespons ${res.status}`);
  return data;
}
export async function getHealth(){const res=await fetch('/api/health');if(!res.ok)throw new Error(`Server merespons dengan status ${res.status}`);return res.json()}
export const registerAccount=(body)=>api('/auth/register',{method:'POST',body:JSON.stringify(body)});
export const loginAccount=(body)=>api('/auth/login',{method:'POST',body:JSON.stringify(body)});
export const getMe=()=>api('/auth/me');
export const getStats=()=>api('/stats');
export const getActivity=()=>api('/activity');
export const publishPublicKey=(body)=>api('/keys',{method:'POST',body:JSON.stringify(body)});
export const listPublicKeys=()=>api('/keys');
export const saveSignatureMetadata=(body)=>api('/signatures',{method:'POST',body:JSON.stringify(body)});
export const recordActivity=(body)=>api('/activity',{method:'POST',body:JSON.stringify(body)});
