import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { GoogleCompleteForm } from "@/components/auth/GoogleCompleteForm";

export const metadata: Metadata = { title: "Finish creating your account" };

export default function GoogleRegisterPage() {
  return (
    <AuthCard title="Finish creating your account" description="Your Google email is verified. We just need a few details.">
      <GoogleCompleteForm />
    </AuthCard>
  );
}
