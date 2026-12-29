import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/contexts/AuthContext'
import Layout from '@/components/Layout'

import Dashboard from '@/pages/Dashboard'
import FechamentoRapidoPage from '@/pages/FechamentoRapido'
import CorretoresPage from '@/pages/Corretores'
import FichaCorretorPage from '@/pages/FichaCorretor'
import CaptacoesPage from '@/pages/Captacoes'
import ApuracaoMensalPage from '@/pages/ApuracaoMensal'
import PessoasPage from '@/pages/Pessoas'
import LancamentosPage from '@/pages/Lancamentos'
import ExtratoMensalPage from '@/pages/ExtratoMensal'
import AdminPage from '@/pages/Admin'
import RedefinirSenhaPage from '@/pages/RedefinirSenha'
import NotFound from '@/pages/NotFound'

const App = () => (
  <BrowserRouter>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/fechamento" element={<FechamentoRapidoPage />} />
            <Route path="/corretores" element={<CorretoresPage />} />
            <Route path="/corretores/:id" element={<FichaCorretorPage />} />
            <Route path="/captacoes" element={<CaptacoesPage />} />
            <Route path="/apuracao" element={<ApuracaoMensalPage />} />
            <Route path="/pessoas" element={<PessoasPage />} />
            <Route path="/lancamentos" element={<LancamentosPage />} />
            <Route path="/extrato" element={<ExtratoMensalPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
