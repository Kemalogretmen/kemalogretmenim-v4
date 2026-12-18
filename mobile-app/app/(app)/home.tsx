import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text } from '@/platform/defter';

import { useAuth } from '@/context/AuthContext';
import { useDashboard } from '@/hooks/useDashboard';
import { displayName, roleLabel, shortDate } from '@/lib/format';
import { Action, Icon, IconButton, Notice, Page, Panel, Section, Waiting } from '@/platform/components';
import { openActivity } from '@/platform/navigation';
import { usePlatform } from '@/platform/PlatformContext';

export default function UserPanel() {
  const { palette } = usePlatform();
  const { profile } = useAuth();
  const { data, loading, error, refresh } = useDashboard();
  if (!profile) return null;

  const unread = data?.messages.filter(item => item.recipient_id === profile.id && item.status === 'sent').length;
  const teacher = profile.role === 'teacher';
  const parent = profile.role === 'parent';
  const classes = data?.classes ?? [];
  const assignments = data?.assignments ?? [];
  const children = data?.parentLinks ?? [];
  const completed = data?.progress.filter(item => item.status === 'completed').length ?? 0;

  return <Page title={displayName(profile)} subtitle={`${roleLabel(profile.role)} paneli`} refresh={() => void refresh()} refreshing={loading && !!data}
    action={<IconButton label="Profilim" icon="person-circle-outline" onPress={() => router.push('/(app)/profile')} />}>
    {teacher && profile.approval_status === 'pending' && <Notice text="Öğretmen başvurun yönetici onayı bekliyor." />}
    {!!error && <Panel><Notice text={error} /><Action label="Yeniden dene" secondary icon="refresh-outline" onPress={() => void refresh()} /></Panel>}
    {!!data?.unavailable.length && <Panel><Notice text="Bazı panel bilgileri yüklenemedi." /><Action label="Yeniden dene" secondary icon="refresh-outline" onPress={() => void refresh()} /></Panel>}
    <Section title="Hızlı erişim" />
    <Panel>
      <Shortcut label="Ödevler" icon="clipboard-outline" detail={data && !data.unavailable.includes('assignments') ? `${assignments.length} ödev` : undefined} onPress={() => router.push('/(app)/assignments')} />
      <Shortcut label="Mesajlar" icon="mail-outline" detail={unread && !data?.unavailable.includes('messages') ? `${unread} okunmamış` : undefined} onPress={() => router.push('/(app)/messages')} />
      {parent && <Shortcut label="Öğretmen Onaylı Karneler" icon="document-text-outline" onPress={() => router.push('/family-reports')} />}
      {teacher ? <Shortcut label="Öğretmen Ajandası" icon="calendar-outline" onPress={() => router.navigate('/(app)/agenda')} />
        : <Shortcut label="Eğitim içerikleri" icon="compass-outline" onPress={() => router.navigate('/(app)/explore')} />}
    </Panel>
    {loading && !data && <Waiting />}
    {data && (parent ? <>
      <Section title="Çocuklarım" />
      {!children.length && !data.unavailable.includes('parentLinks') && <Panel><Notice text="Henüz bağlı bir öğrenci yok." /></Panel>}
      {children.map(link => {
        const student = data.profiles.find(person => person.id === link.student_profile_id);
        const done = data.progress.filter(item => item.status === 'completed' &&
          (item.student_profile_id === link.student_profile_id || item.student_membership_id === link.student_membership_id)).length;
        return <Panel key={link.id}>
          <Text style={{ color: palette.text, fontSize: 17, fontWeight: '700' }}>{student ? displayName(student) : 'Öğrenci'}</Text>
          <Text style={{ color: palette.muted, lineHeight: 21 }}>{link.status === 'pending' ? 'Bağlantı onayı bekleniyor.' : data.unavailable.includes('progress') ? 'Ödev takibi şu anda yüklenemedi.' : `${done} tamamlanan ödev`}</Text>
        </Panel>;
      })}
    </> : <>
      <Section title={teacher ? 'Sınıflarım' : 'Sınıf ve ilerleme'} />
      {classes.length > 0 ? <Panel>{classes.map(item => <View key={item.id} style={{ gap: 4 }}>
        <Text style={{ color: palette.text, fontWeight: '700', fontSize: 16 }}>{item.name}</Text>
        {teacher && !data.unavailable.includes('students') && <Text style={{ color: palette.muted }}>{data.students.filter(student => student.class_id === item.id).length} öğrenci</Text>}
      </View>)}</Panel> : !data.unavailable.includes('classes') && <Panel><Notice text="Henüz bir sınıf görünmüyor." /></Panel>}
      {!teacher && !data.unavailable.includes('progress') && <Panel><Text style={{ color: palette.text, fontWeight: '700' }}>{completed} tamamlanan ödev</Text></Panel>}
    </>)}
    {data && !data.unavailable.includes('assignments') && <>
      <Section title="Ödevler" action="Tümünü gör" onPress={() => router.push('/(app)/assignments')} />
      {assignments.slice(0, 4).map(item => <Panel key={item.id}>
        <Text style={{ color: palette.text, fontSize: 17, fontWeight: '700' }}>{item.title}</Text>
        {!!item.instructions && <Text style={{ color: palette.muted, lineHeight: 21 }}>{item.instructions}</Text>}
        {item.due_at && <Text style={{ color: palette.muted, fontSize: 13 }}>Teslim: {shortDate(item.due_at)}</Text>}
        {!!item.content_ref && <Action label="İçeriği aç" icon="arrow-forward" secondary onPress={() => openActivity(item.content_ref, item.title)} />}
      </Panel>)}
      {!assignments.length && <Panel><Notice text="Henüz görüntülenecek ödev yok." /></Panel>}
    </>}
  </Page>;
}

function Shortcut({ label, icon, detail, onPress }: { label: string; icon: string; detail?: string; onPress: () => void }) {
  const { palette } = usePlatform();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', gap: 12, alignItems: 'center', opacity: pressed ? .65 : 1 })}>
    <Icon name={icon} size={22} />
    <View style={{ flex: 1, gap: 3 }}>
      <Text style={{ color: palette.text, fontSize: 16, fontWeight: '600' }}>{label}</Text>
      {!!detail && <Text style={{ color: palette.muted, fontSize: 13 }}>{detail}</Text>}
    </View>
    <Icon name="chevron-forward" color={palette.muted} size={17} />
  </Pressable>;
}
