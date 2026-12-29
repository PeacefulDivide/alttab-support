import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ContactForm } from "./ContactForm";
import "./style.css";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <main>
            <h1>Contact support</h1>
            <ContactForm />
        </main>
    </StrictMode>
);