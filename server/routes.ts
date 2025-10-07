import type { Express } from "express";
import { createServer, type Server } from "http";

// Função auxiliar para obter API Key do Pluggy
async function getPluggyApiKey(): Promise<string> {
  const clientId = process.env.PLUGGY_CLIENT_ID;
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Credenciais do Pluggy não configuradas");
  }

  const authResponse = await fetch("https://api.pluggy.ai/auth", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      clientId,
      clientSecret,
    }),
  });

  if (!authResponse.ok) {
    const errorData = await authResponse.json();
    console.error("Erro na autenticação Pluggy:", errorData);
    throw new Error("Falha na autenticação com Pluggy");
  }

  const { apiKey } = await authResponse.json();
  return apiKey;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Criar item no Pluggy (substitui o widget)
  app.post("/api/pluggy/create-item", async (req, res) => {
    try {
      const { connectorId, cpf } = req.body;

      if (!connectorId || !cpf) {
        return res.status(400).json({
          error: "connectorId e cpf são obrigatórios",
        });
      }

      const apiKey = await getPluggyApiKey();

      // Criar item no Pluggy
      const createItemResponse = await fetch("https://api.pluggy.ai/items", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
        body: JSON.stringify({
          connectorId: Number(connectorId),
          parameters: {
            cpf: cpf.replace(/\D/g, ""), // Remove formatação
          },
          clientUserId: `user-${Date.now()}`,
        }),
      });

      if (!createItemResponse.ok) {
        const errorData = await createItemResponse.json();
        console.error("Erro ao criar item no Pluggy:", errorData);
        return res.status(createItemResponse.status).json({
          error: "Falha ao criar conexão bancária",
          details: errorData,
        });
      }

      const itemData = await createItemResponse.json();
      return res.json(itemData);
    } catch (error) {
      console.error("Erro no endpoint /api/pluggy/create-item:", error);
      return res.status(500).json({
        error: "Erro interno do servidor",
        message: error instanceof Error ? error.message : "Erro desconhecido",
      });
    }
  });

  // Obter status do item (para polling)
  app.get("/api/pluggy/item/:itemId", async (req, res) => {
    try {
      const { itemId } = req.params;

      if (!itemId) {
        return res.status(400).json({
          error: "itemId é obrigatório",
        });
      }

      const apiKey = await getPluggyApiKey();

      // Buscar item no Pluggy
      const itemResponse = await fetch(`https://api.pluggy.ai/items/${itemId}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
      });

      if (!itemResponse.ok) {
        const errorData = await itemResponse.json();
        console.error("Erro ao buscar item no Pluggy:", errorData);
        return res.status(itemResponse.status).json({
          error: "Falha ao buscar status da conexão",
          details: errorData,
        });
      }

      const itemData = await itemResponse.json();
      return res.json(itemData);
    } catch (error) {
      console.error("Erro no endpoint /api/pluggy/item/:itemId:", error);
      return res.status(500).json({
        error: "Erro interno do servidor",
        message: error instanceof Error ? error.message : "Erro desconhecido",
      });
    }
  });

  // [LEGACY] Endpoint antigo para compatibilidade (caso necessário)
  app.get("/api/pluggy/connect-token", async (req, res) => {
    try {
      const apiKey = await getPluggyApiKey();

      // Gerar Connect Token
      const connectTokenResponse = await fetch("https://api.pluggy.ai/connect_token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": apiKey,
        },
        body: JSON.stringify({
          clientUserId: `user-${Date.now()}`,
        }),
      });

      if (!connectTokenResponse.ok) {
        const errorData = await connectTokenResponse.json();
        console.error("Erro ao gerar Connect Token:", errorData);
        return res.status(connectTokenResponse.status).json({
          error: "Falha ao gerar Connect Token",
          details: errorData,
        });
      }

      const { accessToken } = await connectTokenResponse.json();
      return res.json({ accessToken });
    } catch (error) {
      console.error("Erro no endpoint /api/pluggy/connect-token:", error);
      return res.status(500).json({
        error: "Erro interno do servidor",
        message: error instanceof Error ? error.message : "Erro desconhecido",
      });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
