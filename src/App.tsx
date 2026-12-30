import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/contexts/AuthContext'
import Layout, { ExigirGestor, ExigirNivel } from '@/components/Layout'
import MeuExtratoPage from '@/pages/MeuExtrato'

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
import RankingPage from '@/pages/Ranking'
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
            <Route
              path="/"
              element={
                <ExigirGestor>
                  <Dashboard />
                </ExigirGestor>
              }
            />
            <Route
              path="/fechamento"
              element={
                <ExigirGestor>
                  <FechamentoRapidoPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/corretores"
              element={
                <ExigirGestor>
                  <CorretoresPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/corretores/:id"
              element={
                <ExigirGestor>
                  <FichaCorretorPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/captacoes"
              element={
                <ExigirGestor>
                  <CaptacoesPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/apuracao"
              element={
                <ExigirGestor>
                  <ApuracaoMensalPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/pessoas"
              element={
                <ExigirGestor>
                  <PessoasPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/lancamentos"
              element={
                <ExigirGestor>
                  <LancamentosPage />
                </ExigirGestor>
              }
            />
            <Route
              path="/extrato"
              element={
                <ExigirNivel niveis={['extrato_proprio', 'extrato_equipe']}>
                  <ExtratoMensalPage />
                </ExigirNivel>
              }
            />
            <Route
              path="/meu-extrato"
              element={
                <ExigirNivel niveis={['extrato_proprio']}>
                  <MeuExtratoPage />
                </ExigirNivel>
              }
            />
            <Route path="/ranking" element={<RankingPage />} />
            <Route
              path="/admin"
              element={
                <ExigirGestor>
                  <AdminPage />
                </ExigirGestor>
              }
            />
          </Route>
          <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
