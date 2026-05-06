import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, ChevronLeft, Trash2, UserPlus, AlertTriangle } from "lucide-react";
import { format, isPast } from "date-fns";
import { z } from "zod";
import { toast } from "sonner";

type Status = "todo" | "in_progress" | "done";
type Priority = "low" | "medium" | "high";
type Role = "admin" | "member";

interface Project { id: string; name: string; description: string | null; owner_id: string; }
interface Member { id: string; user_id: string; role: Role; profile?: { full_name: string | null; email: string }; }
interface Task {
  id: string; title: string; description: string | null; status: Status; priority: Priority;
  assignee_id: string | null; created_by: string; due_date: string | null;
}

const statusCols: { id: Status; label: string }[] = [
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "done", label: "Done" },
];

const priorityVariant: Record<Priority, "secondary" | "default" | "destructive"> = {
  low: "secondary", medium: "default", high: "destructive",
};

const taskSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
});

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [myRole, setMyRole] = useState<Role | null>(null);

  // task dialog
  const [taskOpen, setTaskOpen] = useState(false);
  const [tTitle, setTTitle] = useState("");
  const [tDesc, setTDesc] = useState("");
  const [tPriority, setTPriority] = useState<Priority>("medium");
  const [tAssignee, setTAssignee] = useState<string>("unassigned");
  const [tDue, setTDue] = useState("");

  // invite dialog
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("member");

  const load = useCallback(async () => {
    if (!id || !user) return;
    setLoading(true);
    const [{ data: p }, { data: m }, { data: t }] = await Promise.all([
      supabase.from("projects").select("*").eq("id", id).maybeSingle(),
      supabase.from("project_members").select("id, user_id, role").eq("project_id", id),
      supabase.from("tasks").select("*").eq("project_id", id).order("created_at", { ascending: false }),
    ]);
    setProject(p as any);
    setTasks((t as any) ?? []);
    if (m && m.length) {
      const userIds = m.map((x: any) => x.user_id);
      const { data: profs } = await supabase.from("profiles").select("id, full_name, email").in("id", userIds);
      const profMap = new Map((profs ?? []).map((p: any) => [p.id, p]));
      const enriched = m.map((mem: any) => ({ ...mem, profile: profMap.get(mem.user_id) }));
      setMembers(enriched as any);
      const me = m.find((x: any) => x.user_id === user.id);
      setMyRole((me?.role as Role) ?? null);
    } else {
      setMembers([]);
    }
    setLoading(false);
  }, [id, user]);

  useEffect(() => { load(); }, [load]);

  const isAdmin = myRole === "admin";

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !id) return;
    const parsed = taskSchema.safeParse({ title: tTitle, description: tDesc || undefined });
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    const { error } = await supabase.from("tasks").insert({
      project_id: id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      priority: tPriority,
      assignee_id: tAssignee === "unassigned" ? null : tAssignee,
      due_date: tDue ? new Date(tDue).toISOString() : null,
      created_by: user.id,
    });
    if (error) { toast.error(error.message); return; }
    setTaskOpen(false);
    setTTitle(""); setTDesc(""); setTPriority("medium"); setTAssignee("unassigned"); setTDue("");
    load();
  };

  const updateStatus = async (taskId: string, status: Status) => {
    const { error } = await supabase.from("tasks").update({ status }).eq("id", taskId);
    if (error) { toast.error(error.message); return; }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));
  };

  const deleteTask = async (taskId: string) => {
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) { toast.error(error.message); return; }
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const inviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    const email = inviteEmail.trim().toLowerCase();
    if (!z.string().email().safeParse(email).success) { toast.error("Invalid email"); return; }
    const { data: profs, error: pErr } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
    if (pErr) { toast.error(pErr.message); return; }
    if (!profs) { toast.error("No user found with that email. They must sign up first."); return; }
    const { error } = await supabase.from("project_members").insert({ project_id: id, user_id: profs.id, role: inviteRole });
    if (error) { toast.error(error.message); return; }
    toast.success("Member added");
    setInviteOpen(false); setInviteEmail(""); setInviteRole("member");
    load();
  };

  const updateMemberRole = async (memberId: string, role: Role) => {
    const { error } = await supabase.from("project_members").update({ role }).eq("id", memberId);
    if (error) { toast.error(error.message); return; }
    load();
  };

  const removeMember = async (memberId: string) => {
    const { error } = await supabase.from("project_members").delete().eq("id", memberId);
    if (error) { toast.error(error.message); return; }
    load();
  };

  const deleteProject = async () => {
    if (!id || !confirm("Delete this project and all its tasks?")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Project deleted");
    window.location.href = "/projects";
  };

  if (loading) return <AppLayout><p className="text-muted-foreground">Loading...</p></AppLayout>;
  if (!project) return <AppLayout><p className="text-muted-foreground">Project not found.</p></AppLayout>;

  const memberById = (uid: string | null) => uid ? members.find((m) => m.user_id === uid) : null;
  const initials = (m?: Member | null) => {
    const name = m?.profile?.full_name || m?.profile?.email || "?";
    return name.split(" ").map((s) => s[0]).slice(0, 2).join("").toUpperCase();
  };

  return (
    <AppLayout>
      <Link to="/projects" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4">
        <ChevronLeft className="h-4 w-4 mr-1" /> All projects
      </Link>
      <div className="flex items-start justify-between mb-8 flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-3xl font-semibold tracking-tight">{project.name}</h1>
            {isAdmin && <Badge variant="secondary">Admin</Badge>}
          </div>
          {project.description && <p className="text-muted-foreground max-w-2xl">{project.description}</p>}
        </div>
        <div className="flex gap-2">
          <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-primary hover:opacity-90"><Plus className="h-4 w-4 mr-2" />New task</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create task</DialogTitle></DialogHeader>
              <form onSubmit={createTask} className="space-y-4">
                <div className="space-y-2"><Label>Title</Label><Input value={tTitle} onChange={(e) => setTTitle(e.target.value)} required maxLength={120} /></div>
                <div className="space-y-2"><Label>Description</Label><Textarea value={tDesc} onChange={(e) => setTDesc(e.target.value)} maxLength={1000} /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Priority</Label>
                    <Select value={tPriority} onValueChange={(v) => setTPriority(v as Priority)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>Due date</Label><Input type="date" value={tDue} onChange={(e) => setTDue(e.target.value)} /></div>
                </div>
                <div className="space-y-2">
                  <Label>Assignee</Label>
                  <Select value={tAssignee} onValueChange={setTAssignee}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {members.map((m) => (
                        <SelectItem key={m.user_id} value={m.user_id}>{m.profile?.full_name || m.profile?.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full bg-gradient-primary">Create task</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="members">Members ({members.length})</TabsTrigger>
          {isAdmin && <TabsTrigger value="settings">Settings</TabsTrigger>}
        </TabsList>

        <TabsContent value="board" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {statusCols.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col.id);
              return (
                <div key={col.id} className="bg-secondary/40 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium text-sm">{col.label}</h3>
                    <Badge variant="secondary">{colTasks.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {colTasks.map((t) => {
                      const assignee = memberById(t.assignee_id);
                      const overdue = t.due_date && t.status !== "done" && isPast(new Date(t.due_date));
                      const canEdit = isAdmin || t.created_by === user?.id || t.assignee_id === user?.id;
                      return (
                        <Card key={t.id} className="p-3 shadow-card">
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h4 className="font-medium text-sm leading-snug">{t.title}</h4>
                            <Badge variant={priorityVariant[t.priority]} className="text-xs shrink-0">{t.priority}</Badge>
                          </div>
                          {t.description && <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{t.description}</p>}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {assignee ? (
                                <Avatar className="h-6 w-6"><AvatarFallback className="text-[10px]">{initials(assignee)}</AvatarFallback></Avatar>
                              ) : <span className="text-xs text-muted-foreground">Unassigned</span>}
                              {t.due_date && (
                                <span className={`text-xs flex items-center gap-1 ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                                  {overdue && <AlertTriangle className="h-3 w-3" />}
                                  {format(new Date(t.due_date), "MMM d")}
                                </span>
                              )}
                            </div>
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-1 mt-3 pt-2 border-t">
                              <Select value={t.status} onValueChange={(v) => updateStatus(t.id, v as Status)}>
                                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="todo">To do</SelectItem>
                                  <SelectItem value="in_progress">In progress</SelectItem>
                                  <SelectItem value="done">Done</SelectItem>
                                </SelectContent>
                              </Select>
                              {isAdmin && (
                                <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => deleteTask(t.id)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          )}
                        </Card>
                      );
                    })}
                    {colTasks.length === 0 && <p className="text-xs text-muted-foreground text-center py-6">No tasks</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="members" className="mt-6">
          <Card className="p-6 shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">Team members</h2>
              {isAdmin && (
                <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" variant="outline"><UserPlus className="h-4 w-4 mr-2" />Add member</Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Add member</DialogTitle></DialogHeader>
                    <form onSubmit={inviteMember} className="space-y-4">
                      <div className="space-y-2"><Label>Email</Label><Input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} required /></div>
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as Role)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <p className="text-xs text-muted-foreground">The user must already have a Task account.</p>
                      <Button type="submit" className="w-full bg-gradient-primary">Add</Button>
                    </form>
                  </DialogContent>
                </Dialog>
              )}
            </div>
            <ul className="divide-y">
              {members.map((m) => (
                <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="h-9 w-9"><AvatarFallback>{initials(m)}</AvatarFallback></Avatar>
                    <div className="min-w-0">
                      <div className="font-medium text-sm truncate">{m.profile?.full_name || m.profile?.email}</div>
                      <div className="text-xs text-muted-foreground truncate">{m.profile?.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && m.user_id !== project.owner_id ? (
                      <>
                        <Select value={m.role} onValueChange={(v) => updateMemberRole(m.id, v as Role)}>
                          <SelectTrigger className="h-8 w-28"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="member">Member</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => removeMember(m.id)}><Trash2 className="h-4 w-4" /></Button>
                      </>
                    ) : (
                      <Badge variant={m.role === "admin" ? "default" : "secondary"}>{m.role}</Badge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </TabsContent>

        {isAdmin && (
          <TabsContent value="settings" className="mt-6">
            <Card className="p-6 shadow-card border-destructive/30">
              <h2 className="font-semibold mb-1">Danger zone</h2>
              <p className="text-sm text-muted-foreground mb-4">Permanently delete this project and all of its tasks.</p>
              <Button variant="destructive" onClick={deleteProject}><Trash2 className="h-4 w-4 mr-2" />Delete project</Button>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </AppLayout>
  );
}
