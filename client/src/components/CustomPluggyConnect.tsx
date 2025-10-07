import { useEffect, useState, useCallback } from "react";
import { QrCode, Loader2, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Bank, PluggyItemResponse } from "@shared/schema";

interface CustomPluggyConnectProps {
  bank: Bank;
  cpf: string;
  onSuccess: (item: PluggyItemResponse) => void;
  onError: (error: string) => void;
  onBack: () => void;
}

export function CustomPluggyConnect({ bank, cpf, onSuccess, onError, onBack }: CustomPluggyConnectProps) {
  const [status, setStatus] = useState<'creating' | 'waiting' | 'success' | 'error'>('creating');
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [itemId, setItemId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [currentItem, setCurrentItem] = useState<PluggyItemResponse | null>(null);

  // Mutation para criar item
  const createItemMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/pluggy/create-item", {
        connectorId: bank.id,
        cpf: cpf,
      });
      return response as any as PluggyItemResponse;
    },
    onSuccess: (data) => {
      setItemId(data.id);
      setCurrentItem(data);
      
      // Verificar se já tem QR code
      if (data.parameter?.imageData) {
        setQrCode(data.parameter.imageData);
        setStatus('waiting');
      } else if (data.executionStatus === 'SUCCESS') {
        setStatus('success');
        onSuccess(data);
      } else if (data.executionStatus === 'ERROR') {
        setStatus('error');
        setErrorMessage(data.error?.message || 'Erro ao conectar com o banco');
        onError(data.error?.message || 'Erro desconhecido');
      } else {
        setStatus('waiting');
      }
    },
    onError: (error: any) => {
      setStatus('error');
      const message = error?.details?.message || error?.message || 'Erro ao criar conexão';
      setErrorMessage(message);
      onError(message);
    },
  });

  // Polling do status do item
  const pollItemStatus = useCallback(async () => {
    if (!itemId) return;

    try {
      const response = await fetch(`/api/pluggy/item/${itemId}`);
      const data = await response.json() as PluggyItemResponse;
      
      setCurrentItem(data);

      // Verificar QR code atualizado
      if (data.parameter?.imageData && data.parameter.imageData !== qrCode) {
        setQrCode(data.parameter.imageData);
      }

      // Verificar status
      if (data.executionStatus === 'SUCCESS') {
        setStatus('success');
        onSuccess(data);
      } else if (data.executionStatus === 'ERROR') {
        setStatus('error');
        setErrorMessage(data.error?.message || 'Erro ao conectar');
        onError(data.error?.message || 'Erro desconhecido');
      }
    } catch (error) {
      console.error('Erro no polling:', error);
    }
  }, [itemId, qrCode, onSuccess, onError]);

  // Iniciar criação do item
  useEffect(() => {
    createItemMutation.mutate();
  }, []);

  // Polling a cada 2 segundos quando em espera
  useEffect(() => {
    if (status === 'waiting' && itemId) {
      const interval = setInterval(pollItemStatus, 2000);
      return () => clearInterval(interval);
    }
  }, [status, itemId, pollItemStatus]);

  const retry = () => {
    setStatus('creating');
    setErrorMessage("");
    setItemId(null);
    setQrCode(null);
    setCurrentItem(null);
    createItemMutation.mutate();
  };

  if (status === 'creating' || createItemMutation.isPending) {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2" data-testid="text-title">
            Preparando Conexão
          </h2>
          <p className="text-sm text-muted-foreground">
            Conectando com {bank.name}
          </p>
        </div>

        <Card className="p-8">
          <div className="flex flex-col items-center justify-center gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Aguarde...</p>
          </div>
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2 text-destructive" data-testid="text-title">
            Erro na Conexão
          </h2>
        </div>

        <Alert variant="destructive">
          <XCircle className="h-4 w-4" />
          <AlertDescription data-testid="text-error-message">
            {errorMessage}
          </AlertDescription>
        </Alert>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={onBack}
            className="flex-1 h-12"
            data-testid="button-back"
          >
            Voltar
          </Button>
          <Button
            onClick={retry}
            className="flex-1 h-12 gap-2"
            data-testid="button-retry"
          >
            <RefreshCw className="h-4 w-4" />
            Tentar Novamente
          </Button>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="space-y-6">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2 text-chart-2" data-testid="text-title">
            Conexão Estabelecida!
          </h2>
          <p className="text-sm text-muted-foreground">
            Sua conta foi conectada com sucesso
          </p>
        </div>

        <Card className="p-8 border-chart-2">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="h-16 w-16 rounded-full bg-chart-2/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-chart-2" />
            </div>
            <p className="text-center font-medium" data-testid="text-success-message">
              Credenciais do Pluggy.ai funcionando corretamente!
            </p>
          </div>
        </Card>

        <Button
          onClick={onBack}
          variant="outline"
          className="w-full h-12"
          data-testid="button-connect-another"
        >
          Conectar Outro Banco
        </Button>
      </div>
    );
  }

  // Status: waiting (exibindo QR code ou aguardando ação)
  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-semibold mb-2" data-testid="text-title">
          Conectar ao {bank.name}
        </h2>
        <p className="text-sm text-muted-foreground">
          {qrCode 
            ? "Escaneie o QR Code com o aplicativo do seu banco"
            : "Aguarde as instruções de conexão"
          }
        </p>
      </div>

      {qrCode ? (
        <Card className="p-8 bg-white dark:bg-white">
          <div className="flex flex-col items-center justify-center gap-4">
            <img 
              src={qrCode} 
              alt="QR Code de autenticação" 
              className="w-64 h-64 object-contain"
              data-testid="img-qr-code"
            />
            <div className="flex items-center gap-2 text-sm text-muted-foreground dark:text-gray-600">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Aguardando autenticação...</span>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="p-8">
          <div className="flex flex-col items-center justify-center gap-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {currentItem?.executionStatus === 'WAITING_USER_INPUT' || currentItem?.executionStatus === 'WAITING_USER_ACTION'
                ? 'Aguardando sua ação...'
                : 'Processando conexão...'}
            </p>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <Alert>
          <QrCode className="h-4 w-4" />
          <AlertDescription className="text-xs">
            {qrCode 
              ? "O QR Code expira rapidamente. Se não funcionar, clique em Voltar e tente novamente."
              : "Preparando sua conexão bancária segura..."
            }
          </AlertDescription>
        </Alert>

        <Button
          variant="outline"
          onClick={onBack}
          className="w-full h-12"
          data-testid="button-back"
        >
          Voltar
        </Button>
      </div>
    </div>
  );
}
