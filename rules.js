export const roles=['admin','doctor','receptionist'];
export const allowed={
 patients:{read:roles,write:['admin','receptionist']},
 staff:{read:['admin','receptionist'],write:['admin']},
 appointments:{read:roles,write:['admin','receptionist']},
 notes:{read:['admin','doctor'],write:['doctor']},
 invoices:{read:['admin','receptionist'],write:['admin','receptionist']}
};
export const can=(role,resource,action)=>allowed[resource]?.[action]?.includes(role)===true;
export const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
export const username=v=>typeof v==='string'&&/^[a-zA-Z0-9_]{3,24}$/.test(v);
export const password=v=>typeof v==='string'&&v.length>=12&&Buffer.byteLength(v)<=72;
export const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export const amount=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0&&v<=10000000;
