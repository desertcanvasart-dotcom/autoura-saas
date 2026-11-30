// The conversation (unified_conversations.id) a Gmail thread is filed under,
// for this company — the Email tab knows only the thread. Null when the
// thread has not synced in yet.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function conversationForThread(supabase: any, tenantId: string, gmailThreadId: string): Promise<string | null> {
  const { data } = await supabase
    .from('email_messages')
    .select('unified_conversation_id')
    .eq('tenant_id', tenantId)
    .eq('gmail_thread_id', gmailThreadId)
    .not('unified_conversation_id', 'is', null)
    .order('sent_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data as { unified_conversation_id?: string | null } | null)?.unified_conversation_id ?? null
}
