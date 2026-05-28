import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

const KEY = "pt_cookie_consent_v1";

export function CookieBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!localStorage.getItem(KEY)) setShow(true);
  }, []);

  const decide = (v: "accept" | "reject") => {
    localStorage.setItem(KEY, v);
    setShow(false);
  };

  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 text-sm md:flex-row md:items-center md:justify-between">
        <p className="text-muted-foreground">
          We use essential cookies for authentication and anonymized analytics to improve the product.
          No PHI is ever collected. See our{" "}
          <Link to="/privacy" className="underline underline-offset-4">Privacy Policy</Link>.
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => decide("reject")}>Reject</Button>
          <Button size="sm" onClick={() => decide("accept")}>Accept</Button>
        </div>
      </div>
    </div>
  );
}
