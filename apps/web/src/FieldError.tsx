export function FieldError({ messages }: { messages?: string[] }) {
    if (!messages) return null;
    return <span className="error">{messages[0]}</span>;
}