import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type"); // frente, verso, selfie

    if (!id || !type) {
      return new Response("Parâmetros ausentes (id, type)", { status: 400 });
    }

    // Busca o usuário no banco de dados
    const user = await prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      return new Response("Usuário não encontrado", { status: 404 });
    }

    // Identifica qual imagem retornar
    let base64Data = "";
    if (type === "frente") {
      base64Data = user.docFrente;
    } else if (type === "verso") {
      base64Data = user.docVerso;
    } else if (type === "selfie") {
      base64Data = user.selfie;
    }

    if (!base64Data) {
      return new Response("Imagem não encontrada", { status: 404 });
    }

    // Decodifica a imagem Base64
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return new Response("Formato de imagem inválido", { status: 400 });
    }

    const contentType = matches[1];
    const buffer = Buffer.from(matches[2], "base64");

    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Length": buffer.length.toString(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error) {
    console.error("Erro ao carregar imagem:", error);
    return new Response("Erro interno do servidor", { status: 500 });
  }
}
