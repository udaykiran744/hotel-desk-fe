import { notFound, redirect } from 'next/navigation'
import { WorkspaceAccess, WorkspaceUnavailable } from '@/components/guest-workspace'
import { WorkspaceShell } from '@/components/workspace'
import { getAccount } from '@/lib/account'
import { getSession } from '@/lib/auth'
import { isRole, roleHref } from '@/lib/navigation'

export default async function RoleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ role: string }> }) {
  const { role } = await params
  if (!isRole(role)) notFound()
  const account = await getAccount()
  if (!account) return await getSession() ? <WorkspaceUnavailable/> : <WorkspaceAccess role={role}/>
  if (account.role !== role) redirect(roleHref(account.role))
  return <WorkspaceShell role={role} account={account}>{children}</WorkspaceShell>
}
