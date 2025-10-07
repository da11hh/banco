import { useState } from "react";
import { Card } from "@/components/ui/card";
import { BankSelector } from "@/components/BankSelector";
import { CPFInput } from "@/components/CPFInput";
import { CustomPluggyConnect } from "@/components/CustomPluggyConnect";
import type { Bank, PluggyItemResponse } from "@shared/schema";

type Step = 'bank' | 'cpf' | 'connect';

export default function Home() {
  const [currentStep, setCurrentStep] = useState<Step>('bank');
  const [selectedBank, setSelectedBank] = useState<Bank | undefined>();
  const [cpf, setCpf] = useState<string>("");

  const handleBankSelect = (bank: Bank) => {
    setSelectedBank(bank);
    setCurrentStep('cpf');
  };

  const handleCPFSubmit = (cpfValue: string) => {
    setCpf(cpfValue);
    setCurrentStep('connect');
  };

  const handleSuccess = (item: PluggyItemResponse) => {
    console.log("Conexão estabelecida:", item);
  };

  const handleError = (error: string) => {
    console.error("Erro na conexão:", error);
  };

  const goBack = () => {
    if (currentStep === 'cpf') {
      setCurrentStep('bank');
    } else if (currentStep === 'connect') {
      setCurrentStep('cpf');
    }
  };

  const resetFlow = () => {
    setCurrentStep('bank');
    setSelectedBank(undefined);
    setCpf("");
  };

  return (
    <div className="min-h-screen bg-background py-12 px-4">
      <div className="max-w-md mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold" data-testid="text-main-title">
            Pluggy Test MVP
          </h1>
          <p className="text-muted-foreground">
            Teste de integração com Pluggy.ai
          </p>
        </div>

        <Card className="p-6 md:p-8">
          {currentStep === 'bank' && (
            <BankSelector
              onSelectBank={handleBankSelect}
              selectedBank={selectedBank}
            />
          )}

          {currentStep === 'cpf' && selectedBank && (
            <CPFInput
              onSubmit={handleCPFSubmit}
              onBack={goBack}
            />
          )}

          {currentStep === 'connect' && selectedBank && cpf && (
            <CustomPluggyConnect
              bank={selectedBank}
              cpf={cpf}
              onSuccess={handleSuccess}
              onError={handleError}
              onBack={resetFlow}
            />
          )}
        </Card>

        <div className="text-center text-xs text-muted-foreground">
          <p>Passo {currentStep === 'bank' ? '1' : currentStep === 'cpf' ? '2' : '3'} de 3</p>
        </div>
      </div>
    </div>
  );
}
