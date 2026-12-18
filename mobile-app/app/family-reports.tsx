import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Alert, Modal, Pressable, ScrollView, Switch, View } from 'react-native';
import { Text, TextInput } from '@/platform/defter';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { usePlatform } from '@/platform/PlatformContext';
import { Action, Icon, IconButton, Notice, Page, Panel, Section } from '@/platform/components';
import { familyRpc, FamilyInbox, FamilyMetrics, FamilyReport, FamilySnapshot } from '@/services/familyReports';
import { shortDate } from '@/lib/format';

const empty:FamilyInbox={links:[],reports:[],email_enabled:false};
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v.toLocaleString('tr-TR',{maximumFractionDigits:2}):'—';
export default function FamilyReports() {
  const {profile}=useAuth(),{palette}=usePlatform();
  const owner=profile?.role==='parent'?profile.id:'';
  const [data,setData]=useState<FamilyInbox>(empty),[snapshot,setSnapshot]=useState<FamilySnapshot|null>(null);
  const [activeId,setActiveId]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[page,setPage]=useState(0),[search,setSearch]=useState('');
  const [joining,setJoining]=useState(false),[code,setCode]=useState(''),[name,setName]=useState(''),[number,setNumber]=useState(''),[relationship,setRelationship]=useState('mother');
  const [loadedOwner,setLoadedOwner]=useState('');
  const [selectedChild,setSelectedChild]=useState('');
  const sequence=useRef(0),currentOwner=useRef(owner);currentOwner.current=owner;
  const reload=useCallback(async()=>{
    if(!owner)return;const id=++sequence.current;setLoading(true);
    try{const next=await familyRpc<FamilyInbox>('agenda_family_parent');if(id===sequence.current&&owner===currentOwner.current){setLoadedOwner(owner);setData(next);setError('');}}
    catch(e){if(id===sequence.current){setData(empty);setSnapshot(null);setError((e as Error).message);}}
    finally{if(id===sequence.current)setLoading(false);}
  },[owner]);
  useFocusEffect(useCallback(()=>{void reload();return()=>{sequence.current++;setSnapshot(null);setActiveId('');setData(empty);};},[reload]));
  useEffect(()=>{setSnapshot(null);setActiveId('');setData(empty);},[owner]);
  useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>{if(state!=='active'){sequence.current++;setSnapshot(null);setActiveId('');}else void reload();});
    return()=>subscription.remove();
  },[reload]);
  useEffect(()=>{
    if(!activeId)return;
    const timer=setInterval(async()=>{try{const fresh=await familyRpc<FamilySnapshot>('agenda_family_read',{p_report_id:activeId});if(currentOwner.current===owner)setSnapshot(fresh);}catch{setSnapshot(null);setActiveId('');void reload();}},60000);
    return()=>clearInterval(timer);
  },[activeId,owner,reload]);
  const back=<IconButton label="Panele dön" icon="chevron-back" onPress={()=>router.canGoBack()?router.back():router.replace('/(app)/home')} />;
  if(!owner)return <Page title="Öğretmen Karneleri" action={back}><Notice text="Bu bölüm yalnızca veli hesaplarına açıktır." /></Page>;
  if(loadedOwner && loadedOwner!==owner)return <Page title="Öğretmen Karneleri" action={back}><Notice text="Hesabınız yükleniyor." /></Page>;
  const filtered=data.reports.filter(r=>(!selectedChild||r.link_id===selectedChild)&&`${r.title} ${r.student_name}`.toLocaleLowerCase('tr-TR').includes(search.toLocaleLowerCase('tr-TR'))),pages=Math.max(1,Math.ceil(filtered.length/10)),at=Math.min(page,pages-1);
  const input={borderWidth:1,borderColor:palette.line,borderRadius:6,padding:12,color:palette.text,minHeight:46};
  const open=async(r:FamilyReport)=>{
    if(busy)return;setBusy(true);const id=++sequence.current;
    try{const next=await familyRpc<FamilySnapshot>('agenda_family_read',{p_report_id:r.id});if(id===sequence.current&&owner===currentOwner.current){setSnapshot(next);setActiveId(r.id);setData(d=>({...d,reports:d.reports.map(x=>x.id===r.id?{...x,unread:false}:x)}));}}
    catch(e){setSnapshot(null);setError((e as Error).message);}finally{setBusy(false);setLoading(false);}
  };
  const mutate=async(fn:()=>Promise<unknown>)=>{setBusy(true);try{await fn();await reload();return true;}catch(e){setError((e as Error).message);return false;}finally{setBusy(false);}};
  return <Page title="Öğretmen Karneleri" action={back} subtitle={`${data.reports.filter(r=>r.unread).length} yeni karne`} refresh={()=>void reload()} refreshing={loading}>
    {!!error&&<Notice text={error} />}
    <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Text style={{flex:1,color:palette.text,lineHeight:22}}>Yeni karne e-posta bildirimleri</Text><Switch accessibilityLabel="Yeni karne e-posta bildirimleri" value={data.email_enabled} disabled={busy} onValueChange={value=>void mutate(()=>familyRpc('agenda_family_preference',{p_email_enabled:value}))} /></View>
    <Section title="Çocuklarım" />
    {data.links.map(l=><View key={l.id} style={{gap:6,paddingVertical:10,borderBottomWidth:1,borderColor:palette.line}}><Text style={{color:palette.text,fontWeight:'700'}}>{l.student_name||l.claim}</Text><Text style={{color:palette.muted}}>{l.allowed?'Öğretmen tarafından onaylandı':l.status==='pending'?'Öğretmen onayı bekleniyor':l.status==='active'?'Yeniden doğrulama gerekli':'Bağlantı kapalı'}</Text>{['pending','active'].includes(l.status)&&<Action label="Bağlantıyı kaldır" secondary disabled={busy} icon="unlink-outline" onPress={()=>Alert.alert('Bağlantıyı kaldır','Bu çocuğun karnelerine erişim duracaktır.',[{text:'Vazgeç',style:'cancel'},{text:'Kaldır',style:'destructive',onPress:()=>void mutate(()=>familyRpc('agenda_family_leave',{p_link_id:l.id}))}])} />}</View>)}
    <Action label={joining?'Başvuruyu kapat':'Ajanda sınıfına katıl'} icon="person-add-outline" secondary onPress={()=>setJoining(!joining)} />
    {joining&&<View style={{gap:12}}><TextInput accessibilityLabel="Sınıf davet kodu" placeholder="Sınıf davet kodu" placeholderTextColor={palette.muted} value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={40} style={input} /><TextInput accessibilityLabel="Çocuğun adı ve soyadı" placeholder="Çocuğun adı ve soyadı" placeholderTextColor={palette.muted} value={name} onChangeText={setName} maxLength={180} style={input} /><TextInput accessibilityLabel="Okul numarası" placeholder="Okul numarası" placeholderTextColor={palette.muted} value={number} onChangeText={setNumber} maxLength={30} keyboardType="number-pad" style={input} /><View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>{[['mother','Anne'],['father','Baba'],['guardian','Vasi']].map(([value,label])=><Action key={value} label={label} secondary={relationship!==value} onPress={()=>setRelationship(value)} />)}</View><Action label="Onay isteği gönder" icon="send-outline" disabled={busy||!code.trim()||!name.trim()} onPress={()=>void mutate(()=>familyRpc('agenda_family_request',{p_code:code,p_child_name:name,p_school_no:number,p_relationship:relationship})).then(ok=>{if(ok){setJoining(false);setCode('');setName('');setNumber('');}})} /></View>}
    <Section title="Paylaşılan Karneler" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}} accessibilityRole="tablist">{[{id:'',student_name:'Tüm çocuklarım'},...data.links.filter(l=>l.allowed)].map(l=><Pressable key={l.id} accessibilityRole="tab" accessibilityState={{selected:selectedChild===l.id}} onPress={()=>{setSelectedChild(l.id);setPage(0);}} style={{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderBottomWidth:2,borderColor:selectedChild===l.id?palette.primary:palette.line}}><Text style={{color:palette.text,fontWeight:selectedChild===l.id?'700':'400'}}>{l.student_name}</Text></Pressable>)}</ScrollView>
    <TextInput accessibilityLabel="Sınav veya çocuk ara" placeholder="Sınav adı ara" placeholderTextColor={palette.muted} value={search} onChangeText={value=>{setSearch(value);setPage(0);}} style={input} />
    {filtered.slice(at*10,at*10+10).map(r=><Panel key={r.id}><Text style={{color:r.unread?palette.text:palette.muted,fontWeight:'700',fontSize:17}}>{r.title}</Text><Text style={{color:palette.muted}}>{r.student_name} · {shortDate(r.exam_date)}</Text><Text style={{color:r.unread?palette.primary:palette.muted}}>{r.unread?'Yeni karne':'Okundu'}</Text><Action label="Karneyi aç" icon="document-text-outline" secondary disabled={busy} onPress={()=>void open(r)} /></Panel>)}
    {!filtered.length&&<Notice text="Öğretmenin paylaştığı karne henüz yok." />}
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><PagerButton label="Önceki sayfa" icon="chevron-back" disabled={!at} onPress={()=>setPage(at-1)} /><Text style={{color:palette.muted}}>{at+1} / {pages}</Text><PagerButton label="Sonraki sayfa" icon="chevron-forward" disabled={at===pages-1} onPress={()=>setPage(at+1)} /></View>
    <Modal visible={!!snapshot} animationType="slide" onRequestClose={()=>{setSnapshot(null);setActiveId('');}}><SafeAreaView style={{flex:1,backgroundColor:palette.background}}><ScrollView contentContainerStyle={{padding:20,gap:18}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{color:palette.text,fontWeight:'700',fontSize:20}}>{snapshot?.exam_type==='Kitap değerlendirmesi'?'Kitap Değerlendirmesi':'Bireysel Karne'}</Text><IconButton label="Karneyi kapat" icon="close" onPress={()=>{setSnapshot(null);setActiveId('');}} /></View>{snapshot&&<><Text style={{color:palette.text,fontSize:22,fontWeight:'700'}}>{snapshot.exam_name}</Text><Text style={{color:palette.muted}}>{snapshot.student_name} · {snapshot.class_name} · {shortDate(snapshot.exam_date)}</Text><Metrics value={snapshot.total} />{typeof snapshot.class_average==='number'&&<Text style={{color:palette.text}}>Sınıf ortalaması: %{num(snapshot.class_average)}</Text>}{typeof snapshot.rank==='number'&&<Text style={{color:palette.text}}>Sınıf sırası: {num(snapshot.rank)} / {num(snapshot.participant_count)}</Text>}{snapshot.exam_type!=='Kitap değerlendirmesi'&&Object.entries(snapshot.subjects).map(([subject,value])=><View key={subject} style={{gap:10,borderTopWidth:1,borderColor:palette.line,paddingTop:14}}><Text style={{color:palette.text,fontWeight:'700',fontSize:17}}>{subject}</Text><View accessibilityLabel={`Başarı yüzde ${num(value.percent)}`} style={{height:8,backgroundColor:palette.line,borderRadius:3}}><View style={{height:8,width:`${Math.max(0,Math.min(100,value.percent))}%`,backgroundColor:palette.primary,borderRadius:3}} /></View><Metrics value={value} /></View>)}{!!snapshot.note&&<><Section title="Öğretmenin notu" /><Text selectable style={{color:palette.text,lineHeight:24}}>{snapshot.note}</Text></>}<Text style={{color:palette.muted}}>Paylaşım: {shortDate(snapshot.published_at)} · Sürüm {snapshot.revision}</Text></>}</ScrollView></SafeAreaView></Modal>
  </Page>;
}
function Metrics({value}:{value:FamilyMetrics}) {
  const {palette}=usePlatform();
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>{[['percent','Başarı'],['d','Doğru'],['y','Yanlış'],['b','Boş'],['net','Net'],['score','Puan']].map(([key,label])=>typeof value[key as keyof FamilyMetrics]==='number'&&<View key={key} style={{minWidth:74,gap:5}}><Text style={{color:palette.muted,fontSize:13}}>{label}</Text><Text style={{color:palette.text,fontSize:18,fontWeight:'700'}}>{key==='percent'?'%':''}{num(value[key as keyof FamilyMetrics])}{key==='score'?` / ${num(value.maxScore)}`:''}</Text></View>)}</View>;
}
function PagerButton({label,icon,disabled,onPress}:{label:string;icon:string;disabled:boolean;onPress:()=>void}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',opacity:disabled ? 0.4 : 1}}><Icon name={icon} /></Pressable>;
}
