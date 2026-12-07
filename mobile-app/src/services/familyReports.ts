import { supabase } from '@/lib/supabase';

export type FamilyLink = {id:string;claim:string;student_name:string|null;status:string;allowed:boolean;relationship:string};
export type FamilyReport = {id:string;link_id:string;title:string;student_name:string;exam_date:string;published_at:string;unread:boolean;revision:number};
export type FamilyMetrics = {percent:number;d?:number;y?:number;b?:number;net?:number;score?:number;maxScore?:number};
export type FamilySnapshot = {student_name:string;class_name:string;exam_name:string;exam_date:string;exam_type?:string;total:FamilyMetrics;subjects:Record<string,FamilyMetrics>;note?:string;class_average?:number;rank?:number;participant_count?:number;published_at:string;revision:number};
export type FamilyInbox = {links:FamilyLink[];reports:FamilyReport[];email_enabled:boolean};
export async function familyRpc<T>(name:string, args?:Record<string,unknown>):Promise<T> {
  const {data,error}=await supabase.rpc(name,args);
  if(error) {
    if(['PGRST202','42883'].includes(error.code))throw new Error('Öğretmen karne paylaşımı henüz etkinleştirilmemiş.');
    throw new Error(error.message);
  }
  return data as T;
}
