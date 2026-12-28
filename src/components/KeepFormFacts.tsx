"use client";

import { useEffect } from "react";
import { keepFormFacts, type FormFacts } from "@/lib/formFacts";

/** Hands what the server loaded to the forms' loading states. Draws nothing. */
export function KeepFormFacts({ facts }: { facts: FormFacts }) {
  useEffect(() => keepFormFacts(facts), [facts]);
  return null;
}
