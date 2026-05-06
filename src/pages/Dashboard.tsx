import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, AlertTriangle, ListTodo, FolderKanban } from "lucide-react";
import { format, isPast } from "date-fns";

interface TaskRow {
  id: string;
  title: string;
  status: "todo" | "in_progress" | "done";
  due_date: string | null;
  project_id: string;
  projects: { name: string } | null;
}

const statusLabel = { todo: "To do", in_progress: "In progress", done: "Done" } as const;

export default function Dashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [projectCount, setProjectCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: t }, { count }] = await Promise.all([
        supabase.from("tasks").select("id, title, status, due_date, project_id, projects(name)").eq("assignee_id", user.id).order("due_date", { ascending: true, nullsFirst: false }),
        supabase.from("projects").select("*", { count: "exact", head: true }),
      ]);
      setTasks((t as any) ?? []);
      setProjectCount(count ?? 0);
      setLoading(false);
    })();
  }, [user]);

  const overdue = tasks.filter((t) => t.status !== "done" && t.due_date && isPast(new Date(t.due_date)));
  const inProgress = tasks.filter((t) => t.status === "in_progress");
  const done = tasks.filter((t) => t.status === "done");
  const todo = tasks.filter((t) => t.status === "todo");

  const stats = [
    { label: "Projects", value: projectCount, icon: FolderKanban, color: "text-primary" },
    { label: "To do", value: todo.length, icon: ListTodo, color: "text-muted-foreground" },
    { label: "In progress", value: inProgress.length, icon: Clock, color: "text-warning" },
    { label: "Overdue", value: overdue.length, icon: AlertTriangle, color: "text-destructive" },
  ];

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">An overview of your work.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {stats.map((s) => (
          <Card key={s.label} className="p-5 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">{s.label}</span>
              <s.icon className={`h-4 w-4 ${s.color}`} />
            </div>
            <div className="text-3xl font-semibold tracking-tight">{s.value}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 shadow-card">
          <h2 className="font-semibold mb-4 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" /> Overdue
          </h2>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p> :
            overdue.length === 0 ? <p className="text-sm text-muted-foreground">Nothing overdue. </p> : (
            <ul className="space-y-2">
              {overdue.map((t) => (
                <li key={t.id}>
                  <Link to={`/projects/${t.project_id}`} className="flex items-center justify-between p-3 rounded-md hover:bg-secondary transition-colors">
                    <div>
                      <div className="font-medium text-sm">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.projects?.name}</div>
                    </div>
                    <Badge variant="destructive">{format(new Date(t.due_date!), "MMM d")}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6 shadow-card">
          <h2 className="font-semibold mb-4 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" /> My tasks
          </h2>
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p> :
            tasks.length === 0 ? <p className="text-sm text-muted-foreground">No tasks assigned.</p> : (
            <ul className="space-y-2">
              {tasks.slice(0, 8).map((t) => (
                <li key={t.id}>
                  <Link to={`/projects/${t.project_id}`} className="flex items-center justify-between p-3 rounded-md hover:bg-secondary transition-colors">
                    <div>
                      <div className="font-medium text-sm">{t.title}</div>
                      <div className="text-xs text-muted-foreground">{t.projects?.name}</div>
                    </div>
                    <Badge variant="secondary">{statusLabel[t.status]}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
