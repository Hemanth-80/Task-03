import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { CheckCircle2, Users, LayoutDashboard, ListChecks } from "lucide-react";

const Index = () => {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="container flex h-16 items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-primary flex items-center justify-center shadow-elegant">
            <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold tracking-tight">Task</span>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link to={user ? "/dashboard" : "/auth"}>{user ? "Open app" : "Sign in"}</Link>
        </Button>
      </header>

      <main className="container py-20 md:py-32">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent text-accent-foreground text-xs font-medium mb-6">
            Built for high-performing teams
          </div>
          <h1 className="text-4xl md:text-5xl font-semibold tracking-tight mb-6">
            Plan, track and ship work — together.
          </h1>
          <p className="text-lg text-muted-foreground mb-10 max-w-xl mx-auto">
            A clean, fast task manager for teams. Create projects, assign work, and watch progress in real time.
          </p>
          <div className="flex items-center justify-center gap-3">
            <Button asChild size="lg" className="bg-gradient-primary hover:opacity-90 shadow-elegant">
              <Link to={user ? "/dashboard" : "/auth"}>{user ? "Go to dashboard" : "Get started — it's free"}</Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24 max-w-4xl mx-auto">
          {[
            { icon: LayoutDashboard, title: "Smart dashboard", desc: "See overdue work, in-progress tasks and project counts at a glance." },
            { icon: ListChecks, title: "Project tasks", desc: "Triage tasks across To do, In progress and Done with priorities and due dates." },
            { icon: Users, title: "Roles & access", desc: "Admins manage projects and members. Everyone stays in sync." },
          ].map((f) => (
            <div key={f.title} className="p-6 rounded-xl bg-card shadow-card">
              <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center mb-4">
                <f.icon className="h-5 w-5 text-accent-foreground" />
              </div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Index;
