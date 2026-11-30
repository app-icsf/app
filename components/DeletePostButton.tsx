"use client";
import { deletePost } from "@/lib/actions";

export default function DeletePostButton({ postId, path, replies = 0, reply = false }: { postId: string; path: string; replies?: number; reply?: boolean }) {
  const warning = `¿Eliminar ${reply ? "tu respuesta" : "tu publicación"}?${replies ? ` También se ${replies === 1 ? "borra su respuesta" : `borran sus ${replies} respuestas`}.` : ""} No se puede deshacer.`;
  return (
    <form action={deletePost.bind(null, postId, path)} onSubmit={(e) => { if (!confirm(warning)) e.preventDefault(); }}>
      <button aria-label={reply ? "Eliminar tu respuesta" : "Eliminar tu publicación"} title="Eliminar" className="min-w-[32px] min-h-[32px] flex items-center justify-center text-text-muted">
        <span className="material-symbols-outlined text-[18px]">delete</span>
      </button>
    </form>
  );
}
