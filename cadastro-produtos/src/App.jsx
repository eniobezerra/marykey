import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import Tesseract from 'tesseract.js';

// Componente React (default export) - aplicativo single-file
// Requisitos atendidos:
// - Cadastrar produtos (nome + preço)
// - Gerar planilha Excel (.xlsx) com os produtos cadastrados
// - Scanner para capturar o NOME do produto via câmera (OCR) e permitir inserir o preço manualmente
// - Armazenamento em localStorage
// Uso: colocar este arquivo em um projeto React (CRA / Vite). Instalar dependências:
// npm install xlsx tesseract.js

export default function CadastroProdutosApp() {
  const [produtos, setProdutos] = useState(() => {
    try {
      const raw = localStorage.getItem('produtos');
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  });

  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState('');
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const fileInputRef = useRef(null);

  function salvarLocalStorage(novos) {
    setProdutos(novos);
    localStorage.setItem('produtos', JSON.stringify(novos));
  }

  function adicionarProduto(e) {
    e && e.preventDefault();
    if (!nome.trim()) {
      alert('Digite o nome do produto.');
      return;
    }
    const valor = parseFloat(preco.toString().replace(',', '.'));
    if (isNaN(valor)) {
      alert('Preço inválido. Use números, ex: 3.50 ou 3,50');
      return;
    }
    const novo = { id: Date.now(), nome: nome.trim(), preco: Number(valor.toFixed(2)) };
    const novos = [novo, ...produtos];
    salvarLocalStorage(novos);
    setNome('');
    setPreco('');
  }

  function removerProduto(id) {
    const novos = produtos.filter(p => p.id !== id);
    salvarLocalStorage(novos);
  }

  function exportarExcel() {
    if (produtos.length === 0) {
      alert('Lista vazia. Cadastre produtos antes de exportar.');
      return;
    }
    // Preparar dados
    const dados = produtos.map(p => ({ Nome: p.nome, Preco: p.preco }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(dados);
    XLSX.utils.book_append_sheet(wb, ws, 'Produtos');
    XLSX.writeFile(wb, `produtos_${new Date().toISOString().slice(0,10)}.xlsx`);
  }

  async function handleFileChange(ev) {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    setOcrStatus('Iniciando OCR...');
    setOcrProgress(0);
    try {
      const worker = Tesseract.createWorker({
        logger: m => {
          if (m.status === 'recognizing text' && m.progress) {
            setOcrProgress(Math.round(m.progress * 100));
          }
        }
      });
      await worker.load();
      await worker.loadLanguage('por');
      await worker.initialize('por');
      const { data } = await worker.recognize(file);
      await worker.terminate();
      const texto = data && data.text ? data.text : '';
      // Tenta extrair a linha mais significativa
      const linhas = texto.split('\n').map(l => l.trim()).filter(Boolean);
      let detectado = linhas.length ? linhas[0] : texto.trim();
      // Se estiver vazio, pega a maior linha por tamanho
      if (!detectado && linhas.length) {
        detectado = linhas.reduce((a,b)=> a.length>b.length?a:b, '');
      }
      setNome(detectado);
      setOcrStatus('OCR concluído');
      setTimeout(()=> setOcrStatus(''), 2000);
    } catch (err) {
      console.error(err);
      setOcrStatus('Erro no OCR: ' + (err.message || err));
    } finally {
      setOcrProgress(0);
      // limpar input para permitir reuso de mesma imagem
      if (fileInputRef.current) fileInputRef.current.value = null;
    }
  }

  function abrirCameraParaScan() {
    // Usa input file com capture="environment" para abrir a câmera no celular
    if (fileInputRef.current) fileInputRef.current.click();
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-bold mb-4">Cadastro de Produtos</h1>

        <form onSubmit={adicionarProduto} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Nome do produto (pode vir do scan)</label>
            <input
              value={nome}
              onChange={e => setNome(e.target.value)}
              placeholder="Ex: Coca 350ml"
              className="w-full p-2 border rounded"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Preço (R$)</label>
            <input
              value={preco}
              onChange={e => setPreco(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
              className="w-full p-2 border rounded"
            />
          </div>

          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 rounded bg-blue-600 text-white">Adicionar</button>
            <button type="button" onClick={abrirCameraParaScan} className="px-4 py-2 rounded border">Scanear nome (câmera)</button>
            <button type="button" onClick={exportarExcel} className="px-4 py-2 rounded bg-green-600 text-white ml-auto">Exportar Excel</button>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            {ocrStatus && (
              <div className="mt-2 text-sm">
                <strong>OCR:</strong> {ocrStatus} {ocrProgress ? `(${ocrProgress}%)` : ''}
              </div>
            )}
          </div>
        </form>

        <hr className="my-4" />

        <div>
          <h2 className="text-lg font-semibold mb-2">Produtos cadastrados ({produtos.length})</h2>
          {produtos.length === 0 ? (
            <div className="text-sm text-gray-500">Nenhum produto cadastrado</div>
          ) : (
            <ul className="space-y-2">
              {produtos.map(p => (
                <li key={p.id} className="flex items-center justify-between p-2 border rounded">
                  <div>
                    <div className="font-medium">{p.nome}</div>
                    <div className="text-sm text-gray-600">R$ {Number(p.preco).toFixed(2)}</div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <button onClick={() => { setNome(p.nome); setPreco(p.preco); }} className="text-sm px-3 py-1 border rounded">Editar</button>
                    <button onClick={() => removerProduto(p.id)} className="text-sm px-3 py-1 bg-red-500 text-white rounded">Remover</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-6 text-xs text-gray-500">
          <p>Como funciona o scan: ao clicar em "Scanear nome (câmera)" seu celular abrirá a câmera. Tire uma foto do rótulo/etiqueta do produto — o sistema tentará extrair texto (OCR) e preencher o campo Nome automaticamente. Em seguida, ajuste o nome se necessário e digite o preço manualmente antes de adicionar.</p>
          <p className="mt-2">Notas técnicas: para OCR usamos <code>tesseract.js</code>. O reconhecimento pode variar conforme qualidade da foto, iluminação e idioma. Teste em português (pt). Em conexões lentas o processo pode demorar alguns segundos.</p>
        </div>

      </div>
    </div>
  );
}
