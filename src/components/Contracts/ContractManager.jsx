import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Printer,
  Calendar,
  CheckCircle,
  Clock,
  Layers,
  FileCheck,
  FileSpreadsheet,
  ScrollText,
  FilePlus,
  Eye,
  AlertCircle,
  Sparkles,
  UploadCloud,
  Wand2,
  BrainCircuit,
  Trash2,
  BookOpen,
  FileUp,
  CheckCircle2,
  FolderPlus,
  Zap,
  ArrowRight,
  HelpCircle
} from 'lucide-react';
import { Badge } from '../Common/Badge';
import { Modal } from '../Common/Modal';
import { exportToExcel } from '../../utils/exportExcel';
import { formatDateVN, formatDateRangeVN, formatMoneyVN } from '../../utils/formatters';
import { api } from '../../services/api';
import { hasPermission } from '../../utils/permissionHelper';
import { getCurrentFinanceYear } from '../../utils/financeHelper';

const DEFAULT_TERMS = `ĐIỀU 1: ĐỐI TƯỢNG VÀ NỘI DUNG THỰC HIỆN
1.1. Bên B cam kết cung cấp sản phẩm/dịch vụ theo đúng yêu cầu kỹ thuật, tiêu chuẩn chất lượng và phạm vi thỏa thuận.
1.2. Bên A có trách nhiệm phối hợp, cung cấp tài liệu và điều kiện cần thiết để Bên B thực hiện nghĩa vụ.

ĐIỀU 2: GIÁ TRỊ HỢP ĐỒNG VÀ PHƯƠNG THỨC THANH TOÁN
2.1. Tổng giá trị hợp đồng được quy định tại mục Giá Trị Hợp Đồng (đã bao gồm các loại thuế và chi phí theo luật định).
2.2. Phương thức thanh toán: Chuyển khoản ngân hàng. Thanh toán chia làm các đợt theo thỏa thuận và biên bản nghiệm thu từng giai đoạn.

ĐIỀU 3: THỜI HẠN THỰC HIỆN VÀ NGHIỆM THU
3.1. Hợp đồng có hiệu lực kể từ ngày bắt đầu đến hết ngày kết thúc theo thỏa thuận.
3.2. Việc bàn giao kết quả thực hiện phải được lập thành Biên bản nghiệm thu có chữ ký của đại diện có thẩm quyền của hai bên.

ĐIỀU 4: QUYỀN VÀ NGHĨA VỤ CỦA CÁC BÊN
4.1. Bên A có quyền yêu cầu Bên B thực hiện đúng tiến độ, chất lượng và đảm bảo tuyệt đối bảo mật thông tin.
4.2. Bên B có nghĩa vụ bảo hành, hỗ trợ kỹ thuật và bảo trì sản phẩm theo đúng cam kết trong hợp đồng.

ĐIỀU 5: ĐIỀU KHOẢN CHUNG VÀ GIẢI QUYẾT TRANH CHẤP
5.1. Hai bên cam kết thực hiện nghiêm túc mọi điều khoản đã thỏa thuận trong hợp đồng và các phụ lục đính kèm (nếu có).
5.2. Mọi tranh chấp phát sinh sẽ được giải quyết trước hết thông qua thương lượng hòa giải. Nếu không giải quyết được sẽ đưa ra Tòa án có thẩm quyền để giải quyết.`;

// Helper trích xuất an toàn danh sách phụ lục từ hợp đồng (dù lưu dạng Array hay chuỗi JSON)
export function getAppendices(contract) {
  if (!contract) return [];
  if (Array.isArray(contract.appendices)) return contract.appendices;
  if (typeof contract.appendices === 'string' && contract.appendices.trim()) {
    try {
      const parsed = JSON.parse(contract.appendices);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function ContractManager({ 
  contracts = [], 
  handovers = [], 
  assets = [], 
  users = [], 
  onRefresh,
  userRole = 'ADMIN',
  currentUser,
  companySettings,
  licenseInfo,
  onOpenUpgrade 
}) {
  const canView = hasPermission(currentUser, companySettings, 'contracts_view') || userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';
  const canCreate = hasPermission(currentUser, companySettings, 'contracts_create') || userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';
  const canAi = hasPermission(currentUser, companySettings, 'contracts_ai') || userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';
  const canHandover = hasPermission(currentUser, companySettings, 'assets_handover') || userRole === 'ADMIN' || userRole === 'SUPER_ADMIN';
  const [activeSubTab, setActiveSubTab] = useState('CONTRACTS'); // 'CONTRACTS' hoặc 'HANDOVERS'
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [previewHandover, setPreviewHandover] = useState(null);
  const [previewContract, setPreviewContract] = useState(null);
  const [appendixContract, setAppendixContract] = useState(null);

  const [contractForm, setContractForm] = useState({
    title: '',
    type: 'PARTNER',
    partner_name: '',
    value: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    terms: DEFAULT_TERMS,
    notes: ''
  });

  const [handoverForm, setHandoverForm] = useState({
    asset_id: '',
    user_id: '',
    type: 'HANDOVER',
    handover_date: new Date().toISOString().split('T')[0],
    condition: 'Thiết bị hoạt động hoàn hảo, nguyên tem bảo hành, đầy đủ sạc và phụ kiện',
    notes: ''
  });

  const [appendixForm, setAppendixForm] = useState({
    title: '',
    date: new Date().toISOString().split('T')[0],
    adjustment_value: '0',
    content: ''
  });
  const [isSubmittingAppendix, setIsSubmittingAppendix] = useState(false);

  // ================= AI CONTRACT TEMPLATES STATE =================
  const [aiTemplates, setAiTemplates] = useState([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [isLearnModalOpen, setIsLearnModalOpen] = useState(false);
  const [isAiDraftModalOpen, setIsAiDraftModalOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  // Form Học Mẫu Hợp Đồng
  const [learnForm, setLearnForm] = useState({
    rawContent: '',
    titleHint: '',
    categoryHint: 'Hợp Đồng Dịch Vụ',
    typeHint: 'SERVICE',
    fileName: ''
  });
  const [isLearning, setIsLearning] = useState(false);
  const [learnedSuccessInfo, setLearnedSuccessInfo] = useState(null);

  // Form Xây Dựng Hợp Đồng Bằng AI
  const [draftForm, setDraftForm] = useState({
    templateId: '',
    partner_name: '',
    representative: '',
    value: '',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    custom_requirements: ''
  });
  const [isDrafting, setIsDrafting] = useState(false);

  // Tải danh sách mẫu đã học
  const loadAiTemplates = async () => {
    try {
      setIsLoadingTemplates(true);
      const res = await api.getAiContractTemplates();
      if (res.success && res.data) {
        setAiTemplates(res.data);
      }
    } catch (err) {
      console.warn('Lỗi khi tải mẫu hợp đồng AI:', err);
    } finally {
      setIsLoadingTemplates(false);
    }
  };

  useEffect(() => {
    loadAiTemplates();
  }, []);

  // Xử lý đọc file khi người dùng upload (.txt, .md, .doc, .docx)
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const baseTitle = file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
    setLearnForm((prev) => ({
      ...prev,
      fileName: file.name,
      titleHint: prev.titleHint || baseTitle
    }));

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result;
      if (typeof text === 'string') {
        setLearnForm((prev) => ({ ...prev, rawContent: text }));
      }
    };
    reader.readAsText(file);
  };

  // Helper thực thi Gemini trực tiếp từ trình duyệt người dùng (IP Việt Nam) với chuỗi fallback đa model
  const callDirectGemini = async (prompt, apiKey, model = 'gemini-flash-latest', temp = 0.2) => {
    const candidateModels = [
      'gemini-flash-latest',
      'gemini-3.5-flash',
      'gemini-3.8-flash',
      'gemini-3.1-flash-lite'
    ];
    if (model && !candidateModels.includes(model)) {
      candidateModels.unshift(model);
    }

    let lastErr = null;

    for (const m of candidateModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: temp,
              maxOutputTokens: 3072
            }
          })
        });

        if (res.ok) {
          const json = await res.json();
          const parts = json?.candidates?.[0]?.content?.parts || [];
          const textParts = parts.filter(p => typeof p.text === 'string' && !p.thought).map(p => p.text);
          const raw = textParts.join('\n\n') || parts.map(p => p.text).filter(Boolean).join('\n\n');
          const clean = raw.replace(/```json/g, '').replace(/```/g, '').trim();
          return JSON.parse(clean);
        } else {
          lastErr = new Error(`Gemini API error on ${m}: ${res.status}`);
          if (res.status === 429 || res.status === 503) {
            await new Promise(r => setTimeout(r, 350));
          }
        }
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('Không thể kết nối đến máy chủ Google Gemini');
  };

  // 1. Cho AI phân tích và học mẫu hợp đồng
  const handleLearnContract = async (e) => {
    if (e) e.preventDefault();
    if (!learnForm.rawContent.trim()) {
      alert('Vui lòng tải lên file hoặc dán nội dung văn bản hợp đồng mẫu để AI học tập!');
      return;
    }

    try {
      setIsLearning(true);
      setLearnedSuccessInfo(null);
      const res = await api.learnAiContract(learnForm);

      let resultTemplate = res.data;

      // Nếu Cloudflare Worker bị giới hạn IP, Frontend gọi thẳng Gemini
      if (res.data?.needClientGemini && res.data?.geminiApiKey) {
        const clientParsed = await callDirectGemini(
          res.data.prompt,
          res.data.geminiApiKey,
          res.data.geminiModel,
          0.2
        );

        // Lưu mẫu đã học vào hệ thống
        const saveRes = await api.saveAiContractTemplate({
          title: clientParsed.title || learnForm.titleHint || 'Mẫu Hợp Đồng Đã Học',
          type: clientParsed.type || learnForm.typeHint || 'CONTRACT',
          category_name: clientParsed.category_name || learnForm.categoryHint || 'Hợp Đồng Doanh Nghiệp',
          summary: clientParsed.summary || '',
          structure_schema: clientParsed.structure_schema || {},
          sample_content: clientParsed.sample_content || learnForm.rawContent
        });

        resultTemplate = { id: saveRes.data?.id, ...clientParsed };
      }

      setLearnedSuccessInfo(resultTemplate);
      await loadAiTemplates();
    } catch (err) {
      console.error('Lỗi khi học mẫu hợp đồng:', err);
      alert('Không thể hoàn tất quá trình học mẫu: ' + (err.message || 'Lỗi không xác định'));
    } finally {
      setIsLearning(false);
    }
  };

  // 2. Dùng AI xây dựng hợp đồng mới từ mẫu đã học
  const handleGenerateContract = async (e) => {
    if (e) e.preventDefault();
    if (!draftForm.partner_name.trim()) {
      alert('Vui lòng nhập tên đối tác / khách hàng ký kết hợp đồng!');
      return;
    }

    try {
      setIsDrafting(true);
      const res = await api.generateAiContract(draftForm);

      let generated = res.data;

      // Client Gemini execution fallback
      if (res.data?.needClientGemini && res.data?.geminiApiKey) {
        generated = await callDirectGemini(
          res.data.prompt,
          res.data.geminiApiKey,
          res.data.geminiModel,
          0.4
        );
      }

      // Tự động điền dữ liệu AI tạo ra vào form Hợp đồng chuẩn
      setContractForm({
        title: generated.title || `Hợp Đồng Hợp Tác - ${draftForm.partner_name}`,
        type: 'PARTNER',
        partner_name: generated.partner_name || draftForm.partner_name,
        value: generated.value || draftForm.value || '0',
        start_date: generated.start_date || draftForm.start_date,
        end_date: generated.end_date || draftForm.end_date,
        terms: generated.terms || DEFAULT_TERMS,
        notes: generated.notes || `Soạn thảo tự động bởi Google Gemini theo thỏa thuận với ${draftForm.partner_name}`
      });

      setIsAiDraftModalOpen(false);
      setIsContractModalOpen(true);
    } catch (err) {
      console.error('Lỗi khi tạo hợp đồng bằng AI:', err);
      alert('Không thể tạo hợp đồng bằng AI: ' + (err.message || 'Lỗi không xác định'));
    } finally {
      setIsDrafting(false);
    }
  };

  // 3. Xóa mẫu đã học
  const handleDeleteTemplate = async (templateId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa mẫu hợp đồng này khỏi kho tri thức AI?')) return;
    try {
      await api.deleteAiContractTemplate(templateId);
      await loadAiTemplates();
    } catch (err) {
      alert('Lỗi xóa mẫu: ' + (err.message || 'Thất bại'));
    }
  };

  // 4. Chọn nhanh 1 mẫu để mở form soạn thảo
  const handleUseTemplateToDraft = (tpl) => {
    setDraftForm((prev) => ({
      ...prev,
      templateId: tpl.id
    }));
    setIsAiDraftModalOpen(true);
  };

  const handleExportContracts = () => {
    if (licenseInfo?.isDemo) {
      if (onOpenUpgrade) {
        onOpenUpgrade('Tính năng Xuất Báo Cáo Hợp Đồng Excel chỉ có trên gói Enterprise!');
      }
      return;
    }
    const exportData = contracts.map((c) => ({
      'Số hợp đồng': c.code,
      'Tên hợp đồng': c.title,
      'Đối tác / Khách hàng': c.partner_name,
      'Giá trị (VNĐ)': formatMoneyVN(c.value, false),
      'Ngày bắt đầu': formatDateVN(c.start_date),
      'Ngày kết thúc': formatDateVN(c.end_date),
      'Số lượng phụ lục': getAppendices(c).length,
      'Trạng thái': c.status === 'ACTIVE' ? 'Hiệu lực' : c.status,
      'Ghi chú': c.notes || ''
    }));
    exportToExcel(exportData, 'Danh_Sach_Hop_Dong', 'Hợp Đồng');
  };

  const handleExportHandovers = () => {
    if (licenseInfo?.isDemo) {
      if (onOpenUpgrade) {
        onOpenUpgrade('Tính năng Xuất Báo Cáo Biên Bản Bàn Giao Excel chỉ có trên gói Enterprise!');
      }
      return;
    }
    const exportData = handovers.map((h) => ({
      'Số biên bản': h.code,
      'Loại': h.type === 'HANDOVER' ? 'Bàn giao sử dụng' : 'Thu hồi',
      'Tài sản bàn giao': h.asset_name,
      'Mã tài sản': h.asset_code,
      'Người nhận': h.user_name,
      'Phòng ban': h.user_department,
      'Ngày bàn giao': formatDateVN(h.handover_date),
      'Hiện trạng': h.condition,
      'Ghi chú': h.notes || ''
    }));
    exportToExcel(exportData, 'Danh_Sach_Bien_Ban_Ban_Giao', 'Biên Bản');
  };

  const handleOpenContractModal = () => {
    if (licenseInfo?.isDemo && contracts.length >= 3) {
      if (onOpenUpgrade) {
        onOpenUpgrade('Phiên bản Dùng Thử (Demo) giới hạn tối đa 3 hợp đồng. Quý khách vui lòng kích hoạt Bản Quyền Enterprise để quản lý không giới hạn!');
      }
      return;
    }
    setIsContractModalOpen(true);
  };

  const handleCreateContract = async (e) => {
    e.preventDefault();
    try {
      await api.createContract(contractForm);
      setIsContractModalOpen(false);
      setContractForm({
        title: '',
        type: 'PARTNER',
        partner_name: '',
        value: '',
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        terms: DEFAULT_TERMS,
        notes: ''
      });
      if (onRefresh) onRefresh();
    } catch (err) {
      if (err.code === 'LICENSE_LIMIT_REACHED' && onOpenUpgrade) {
        onOpenUpgrade(err.message);
        return;
      }
      alert(err.message || 'Lỗi thêm hợp đồng');
    }
  };

  const handleCreateHandover = async (e) => {
    e.preventDefault();
    try {
      await api.createHandover(handoverForm);
      setIsHandoverModalOpen(false);
      setHandoverForm({
        asset_id: '',
        user_id: '',
        type: 'HANDOVER',
        handover_date: new Date().toISOString().split('T')[0],
        condition: 'Thiết bị hoạt động hoàn hảo, nguyên tem bảo hành, đầy đủ sạc và phụ kiện',
        notes: ''
      });
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Lỗi tạo biên bản');
    }
  };

  const handleAddAppendix = async (e) => {
    e.preventDefault();
    if (!appendixContract) return;
    try {
      setIsSubmittingAppendix(true);
      const res = await api.addContractAppendix(appendixContract.id, appendixForm);
      alert(res.message || 'Đã thêm phụ lục hợp đồng thành công!');
      setAppendixForm({
        title: '',
        date: new Date().toISOString().split('T')[0],
        adjustment_value: '0',
        content: ''
      });
      setAppendixContract(null);
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Lỗi thêm phụ lục hợp đồng');
    } finally {
      setIsSubmittingAppendix(false);
    }
  };

  const totalContractValue = contracts.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0);

  if (!canView) {
    return (
      <div className="bg-white p-8 rounded-3xl border border-pastel-200/90 shadow-soft text-center py-16">
        <FileText size={48} className="mx-auto text-slate-300 mb-3" />
        <h3 className="text-base font-bold text-slate-700">Không Có Quyền Truy Cập</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Bộ phận của bạn không được phân quyền xem hoặc quản lý hợp đồng và biên bản bàn giao.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            Quản Lý Hợp Đồng & Biên Bản Bàn Giao
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Lưu trữ hợp đồng đối tác, phụ lục bổ sung, điều khoản điều lệ và in ấn biên bản bàn giao trang thiết bị.
          </p>
        </div>

        {/* Action Buttons in Clean Grid on Mobile */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto">
          {/* Nút 1: Học Mẫu Mới Bằng AI */}
          {canAi && (
            <button
              onClick={() => {
                setLearnedSuccessInfo(null);
                setIsLearnModalOpen(true);
              }}
              className="justify-center inline-flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl text-xs font-bold shadow-soft hover:shadow-soft-lg transition-all active:scale-95"
              title="Tải lên hoặc dán hợp đồng để AI học mô hình cấu trúc"
            >
              <BrainCircuit size={15} />
              <span>AI Học Mẫu Mới</span>
            </button>
          )}

          {/* Nút 2: Soạn Thảo Bằng AI */}
          {canAi && (
            <button
              onClick={() => setIsAiDraftModalOpen(true)}
              className="justify-center inline-flex items-center gap-2 px-3.5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-xs font-bold shadow-soft hover:shadow-soft-lg transition-all active:scale-95"
              title="Dựa trên mẫu đã học để tự động viết hợp đồng cho khách hàng"
            >
              <Wand2 size={15} />
              <span>Soạn Thảo Bằng AI</span>
            </button>
          )}

          <button
            onClick={activeSubTab === 'CONTRACTS' ? handleExportContracts : handleExportHandovers}
            className="justify-center inline-flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
          >
            <FileSpreadsheet size={15} className="text-pastel-600" />
            <span>Xuất Excel</span>
          </button>

          {activeSubTab === 'CONTRACTS' && canCreate ? (
            <button
              onClick={handleOpenContractModal}
              className="justify-center inline-flex items-center gap-2 px-4 py-2.5 bg-pastel-500 hover:bg-pastel-600 text-white rounded-xl text-xs font-bold shadow-soft hover:shadow-soft-lg transition-all active:scale-95"
            >
              <Plus size={15} />
              <span>Thêm Hợp Đồng</span>
            </button>
          ) : activeSubTab === 'HANDOVERS' && canHandover ? (
            <button
              onClick={() => setIsHandoverModalOpen(true)}
              className="justify-center inline-flex items-center gap-2 px-4 py-2.5 bg-pastel-500 hover:bg-pastel-600 text-white rounded-xl text-xs font-bold shadow-soft hover:shadow-soft-lg transition-all active:scale-95"
            >
              <Plus size={15} />
              <span>Lập Biên Bản Mới</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Sub Tabs Selection */}
      <div className="flex flex-wrap items-center gap-2 border-b border-pastel-200/80 pb-3">
        <button
          onClick={() => setActiveSubTab('CONTRACTS')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
            activeSubTab === 'CONTRACTS'
              ? 'bg-pastel-500 text-white shadow-soft'
              : 'text-slate-600 hover:bg-pastel-50'
          }`}
        >
          <FileText size={15} />
          <span>Danh Sách Hợp Đồng ({contracts.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('HANDOVERS')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
            activeSubTab === 'HANDOVERS'
              ? 'bg-pastel-500 text-white shadow-soft'
              : 'text-slate-600 hover:bg-pastel-50'
          }`}
        >
          <FileCheck size={15} />
          <span>Biên Bản Bàn Giao Thiết Bị ({handovers.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('AI_TEMPLATES')}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all ${
            activeSubTab === 'AI_TEMPLATES'
              ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-soft'
              : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
          }`}
        >
          <Sparkles size={15} className={activeSubTab === 'AI_TEMPLATES' ? 'text-amber-300' : 'text-indigo-500'} />
          <span>Mẫu Hợp Đồng AI Đã Học ({aiTemplates.length})</span>
          <span className="text-[10px] bg-amber-400 text-amber-950 px-1.5 py-0.2 rounded-full font-black">
            AI Gemini
          </span>
        </button>
      </div>

      {/* Tab 1: Contracts */}
      {activeSubTab === 'CONTRACTS' && (
        <div className="space-y-4">
          {/* Contracts Overview Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-pastel-50 via-white to-pastel-50/50 border border-pastel-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500 font-medium">Tổng Giá Trị Hợp Đồng Đang Quản Lý</p>
              <h3 className="text-xl sm:text-2xl font-black text-pastel-700 tracking-tight mt-0.5">
                {formatMoneyVN(totalContractValue)}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="px-2.5 py-1 rounded-lg bg-white border border-pastel-200 font-bold text-slate-700">
                {contracts.length} hồ sơ hợp đồng
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-700">
                {contracts.filter(c => c.status === 'ACTIVE').length} đang hiệu lực
              </span>
            </div>
          </div>

          {/* Mobile View: Clean Responsive Cards */}
          <div className="block md:hidden space-y-3">
            {contracts.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-pastel-200/80 shadow-xs text-xs">
                Chưa có hợp đồng nào được lưu trữ.
              </div>
            ) : (
              contracts.map((ctr) => {
                const appendices = getAppendices(ctr);
                return (
                  <div key={ctr.id} className="bg-white p-4 rounded-2xl border border-pastel-200/90 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-pastel-700 bg-pastel-50 px-2.5 py-0.5 rounded-md border border-pastel-200/70">
                        {ctr.code}
                      </span>
                      <Badge variant={ctr.status === 'ACTIVE' ? 'success' : 'default'}>
                        {ctr.status === 'ACTIVE' ? 'Hiệu lực' : ctr.status}
                      </Badge>
                    </div>

                    <h4 className="text-sm font-bold text-slate-800 leading-snug">
                      {ctr.title}
                    </h4>

                    <div className="space-y-1.5 text-xs text-slate-600 pt-1 border-t border-slate-100">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 text-[11px]">Đối tác:</span>
                        <span className="font-semibold text-slate-800 text-right">{ctr.partner_name}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 text-[11px]">Giá trị:</span>
                        <span className="font-black text-pastel-700 text-sm">{formatMoneyVN(ctr.value)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-400 text-[11px]">Thời hạn:</span>
                        <span className="font-mono text-[11px] text-slate-700 font-medium">
                          {formatDateRangeVN(ctr.start_date, ctr.end_date)}
                        </span>
                      </div>
                      {appendices.length > 0 && (
                        <div className="flex justify-between items-center pt-0.5">
                          <span className="text-slate-400 text-[11px]">Phụ lục:</span>
                          <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md text-[11px]">
                            {appendices.length} phụ lục đính kèm
                          </span>
                        </div>
                      )}
                      {ctr.notes && (
                        <p className="text-[11px] text-slate-400 italic pt-1 border-t border-dashed border-slate-100">
                          {ctr.notes}
                        </p>
                      )}
                    </div>

                    {/* Action buttons on card */}
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                      <button
                        onClick={() => setPreviewContract(ctr)}
                        className="justify-center inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-pastel-50 hover:bg-pastel-100 text-pastel-700 font-bold text-xs transition-all active:scale-95"
                      >
                        <Eye size={14} />
                        <span>Xem PDF (A4)</span>
                      </button>

                      <button
                        onClick={() => setAppendixContract(ctr)}
                        className="justify-center inline-flex items-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-all active:scale-95"
                      >
                        <ScrollText size={14} />
                        <span>Phụ Lục ({appendices.length})</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop View: Full Table with forced horizontal scroll */}
          <div className="hidden md:block bg-white rounded-3xl border border-pastel-200/80 shadow-soft overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600" style={{ minWidth: '920px' }}>
                <thead className="bg-pastel-50/70 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-pastel-100">
                  <tr>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Số Hợp Đồng</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap" style={{ minWidth: '220px' }}>Tên Hợp Đồng</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Đối Tác</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Giá Trị</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Thời Hạn (dd/MM/yyyy)</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Phụ Lục</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Trạng Thái</th>
                    <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {contracts.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        Chưa có hợp đồng nào được lưu trữ.
                      </td>
                    </tr>
                  ) : (
                    contracts.map((ctr) => {
                      const appendices = getAppendices(ctr);
                      return (
                        <tr key={ctr.id} className="hover:bg-pastel-50/40 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-pastel-700 whitespace-nowrap">{ctr.code}</td>
                          <td className="py-3.5 px-4 font-bold text-slate-800" style={{ minWidth: '220px' }}>
                            <div>{ctr.title}</div>
                            {ctr.notes && <div className="text-[11px] text-slate-400 font-normal truncate max-w-xs">{ctr.notes}</div>}
                          </td>
                          <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">{ctr.partner_name}</td>
                          <td className="py-3.5 px-4 font-black text-pastel-700 whitespace-nowrap">{formatMoneyVN(ctr.value)}</td>
                          <td className="py-3.5 px-4 text-slate-700 font-mono text-[11px] whitespace-nowrap">
                            {formatDateRangeVN(ctr.start_date, ctr.end_date)}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <button
                              onClick={() => setAppendixContract(ctr)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                                appendices.length > 0
                                  ? 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                              }`}
                            >
                              <ScrollText size={13} />
                              <span>{appendices.length > 0 ? `${appendices.length} phụ lục` : '+ Thêm'}</span>
                            </button>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <Badge variant={ctr.status === 'ACTIVE' ? 'success' : 'default'}>
                              {ctr.status === 'ACTIVE' ? 'Hiệu lực' : ctr.status}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              onClick={() => setPreviewContract(ctr)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pastel-50 hover:bg-pastel-100 text-pastel-700 font-bold text-xs transition-all shadow-2xs"
                              title="Xem văn bản hợp đồng chuẩn PDF A4"
                            >
                              <FileText size={13} />
                              <span>Xem PDF</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Handovers */}
      {activeSubTab === 'HANDOVERS' && (
        <div className="space-y-3">
          {/* Mobile View: Handovers Cards */}
          <div className="block md:hidden space-y-3">
            {handovers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-white rounded-2xl border border-pastel-200/80 shadow-xs text-xs">
                Chưa có biên bản bàn giao nào.
              </div>
            ) : (
              handovers.map((item) => (
                <div key={item.id} className="bg-white p-4 rounded-2xl border border-pastel-200/90 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-pastel-700 bg-pastel-50 px-2.5 py-0.5 rounded-md border border-pastel-200/70">
                      {item.code}
                    </span>
                    <Badge variant={item.type === 'HANDOVER' ? 'primary' : 'warning'}>
                      {item.type === 'HANDOVER' ? 'Bàn giao sử dụng' : 'Thu hồi tài sản'}
                    </Badge>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-800">{item.asset_name}</h4>
                    {item.asset_code && (
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">Mã thiết bị: {item.asset_code}</p>
                    )}
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 pt-1 border-t border-slate-100">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-[11px]">Người nhận:</span>
                      <span className="font-bold text-slate-800">{item.user_name} ({item.user_department})</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 text-[11px]">Ngày lập:</span>
                      <span className="font-mono text-[11px] text-slate-700">{formatDateVN(item.handover_date)}</span>
                    </div>
                    <div className="flex justify-between items-start pt-0.5">
                      <span className="text-slate-400 text-[11px] shrink-0">Hiện trạng:</span>
                      <span className="text-slate-700 text-right text-[11px] pl-2">{item.condition}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setPreviewHandover(item)}
                    className="w-full mt-2 py-2.5 px-3 rounded-xl bg-pastel-50 hover:bg-pastel-100 text-pastel-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs"
                  >
                    <Printer size={14} />
                    <span>In Biên Bản A4</span>
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Desktop View: Full Table with forced horizontal scroll */}
          <div className="hidden md:block bg-white rounded-3xl border border-pastel-200/80 shadow-soft overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600" style={{ minWidth: '850px' }}>
                <thead className="bg-pastel-50/70 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-pastel-100">
                  <tr>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Mã Biên Bản</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Loại Nghiệp Vụ</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap" style={{ minWidth: '180px' }}>Trang Thiết Bị</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Nhân Sự Bàn Giao</th>
                    <th className="py-3.5 px-4 font-bold whitespace-nowrap">Ngày Lập</th>
                    <th className="py-3.5 px-4 font-bold">Hiện Trạng Bàn Giao</th>
                    <th className="py-3.5 px-4 font-bold text-right whitespace-nowrap">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {handovers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        Chưa có biên bản bàn giao nào.
                      </td>
                    </tr>
                  ) : (
                    handovers.map((item) => (
                      <tr key={item.id} className="hover:bg-pastel-50/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-pastel-700 whitespace-nowrap">{item.code}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge variant={item.type === 'HANDOVER' ? 'primary' : 'warning'}>
                            {item.type === 'HANDOVER' ? 'Bàn giao sử dụng' : 'Thu hồi tài sản'}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap" style={{ minWidth: '180px' }}>
                          <span className="font-bold text-slate-800">{item.asset_name}</span>
                          {item.asset_code && (
                            <span className="text-[10px] text-slate-400 block font-mono">{item.asset_code}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-bold text-slate-800">{item.user_name}</span>
                          <span className="text-[11px] text-slate-400 block">{item.user_department}</span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                          {formatDateVN(item.handover_date)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">{item.condition}</td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => setPreviewHandover(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pastel-50 hover:bg-pastel-100 text-pastel-700 font-bold text-xs transition-all shadow-xs"
                          >
                            <Printer size={13} />
                            <span>In Biên Bản</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: MẪU HỢP ĐỒNG AI ĐÃ HỌC ================= */}
      {activeSubTab === 'AI_TEMPLATES' && (
        <div className="space-y-6">
          {/* AI Banner */}
          <div className="p-6 rounded-3xl bg-gradient-to-r from-indigo-950 via-purple-900 to-slate-900 text-white shadow-soft-lg relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none flex items-center pr-8">
              <BrainCircuit size={200} />
            </div>

            <div className="relative z-10 max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-amber-300">
                <Sparkles size={14} />
                <span>Trí Tuệ Nhân Tạo Google Gemini 3.8 Flash</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                Mô Hình Học Tri Thức Hợp Đồng & Biên Bản Doanh Nghiệp
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Tải lên hoặc dán các văn bản hợp đồng / biên bản bàn giao mẫu của doanh nghiệp bạn. 
                AI sẽ tự động đọc hiểu, bóc tách cấu trúc pháp lý, điều khoản và các biến số. 
                Khi khách hàng đưa ra yêu cầu mới, AI sẽ đối chiếu mô hình đã học để tự động xây dựng hợp đồng chính xác, đầy đủ và chuyên nghiệp chỉ trong tích tắc!
              </p>

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    setLearnedSuccessInfo(null);
                    setIsLearnModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs shadow-md transition-all active:scale-95 flex items-center gap-2"
                >
                  <UploadCloud size={16} className="text-indigo-600" />
                  <span>Nhập File & Cho AI Học Mẫu Mới</span>
                </button>
                <button
                  onClick={() => setIsAiDraftModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition-all active:scale-95 flex items-center gap-2"
                >
                  <Wand2 size={16} />
                  <span>Soạn Thảo Hợp Đồng Bằng AI</span>
                </button>
              </div>
            </div>
          </div>

          {/* Template Cards Grid */}
          {isLoadingTemplates ? (
            <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-pastel-200">
              <BrainCircuit size={32} className="animate-spin text-pastel-500 mx-auto mb-2" />
              <p className="text-xs font-semibold">Đang tải kho tri thức mẫu hợp đồng AI...</p>
            </div>
          ) : aiTemplates.length === 0 ? (
            <div className="p-12 text-center text-slate-400 bg-white rounded-3xl border border-pastel-200 space-y-3">
              <BookOpen size={36} className="text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-700">Chưa có mẫu hợp đồng nào trong kho tri thức</h4>
              <p className="text-xs max-w-md mx-auto text-slate-500">
                Hãy nhấn nút "Nhập File & Cho AI Học Mẫu Mới" ở trên để nạp các văn bản hợp đồng mẫu đầu tiên của bạn nhé!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {aiTemplates.map((tpl) => {
                let schema = {};
                try {
                  schema = typeof tpl.structure_schema === 'string' ? JSON.parse(tpl.structure_schema) : (tpl.structure_schema || {});
                } catch (_) {}

                return (
                  <div
                    key={tpl.id}
                    className="bg-white rounded-3xl border border-pastel-200/90 hover:border-indigo-400 hover:shadow-soft-lg transition-all p-5 flex flex-col justify-between space-y-4 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                          {tpl.category_name || 'Hợp Đồng'}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {tpl.type || 'CONTRACT'}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors leading-snug">
                        {tpl.title}
                      </h4>

                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                        {tpl.summary || 'Mẫu hợp đồng đã được AI phân tích và chuẩn hóa cấu trúc.'}
                      </p>

                      {/* Required Placeholders */}
                      {schema.requiredFields && schema.requiredFields.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Trường thông tin cần nhập:
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {schema.requiredFields.slice(0, 4).map((f, fIdx) => (
                              <span key={fIdx} className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md font-medium">
                                {f}
                              </span>
                            ))}
                            {schema.requiredFields.length > 4 && (
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md">
                                +{schema.requiredFields.length - 4}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Articles / Clauses preview */}
                      {schema.articles && schema.articles.length > 0 && (
                        <div className="space-y-1 pt-1">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Điều khoản cốt lõi:
                          </p>
                          <ul className="text-[11px] text-slate-600 space-y-0.5 list-disc list-inside">
                            {schema.articles.slice(0, 3).map((art, aIdx) => (
                              <li key={aIdx} className="truncate">{art}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setPreviewTemplate(tpl)}
                          className="p-2 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                          title="Xem chi tiết mẫu"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all"
                          title="Xóa mẫu này"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <button
                        onClick={() => handleUseTemplateToDraft(tpl)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs hover:shadow-soft transition-all flex items-center gap-1.5"
                      >
                        <Wand2 size={13} />
                        <span>Dùng Mẫu Này</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Tạo Hợp Đồng Mới (Có chỗ nhập Điều khoản & Điều lệ) */}
      <Modal
        isOpen={isContractModalOpen}
        onClose={() => setIsContractModalOpen(false)}
        title="Tạo Hồ Sơ Hợp Đồng Mới (Kèm Điều Khoản & Điều Lệ)"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateContract} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tên hợp đồng *</label>
            <input
              type="text"
              required
              placeholder="VD: Hợp đồng cung cấp giải pháp chuyển đổi số & quản trị tài sản"
              value={contractForm.title}
              onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Đối tác / Khách hàng *</label>
              <input
                type="text"
                required
                placeholder="VD: Công ty Cổ phần Công nghệ Alpha"
                value={contractForm.partner_name}
                onChange={(e) => setContractForm({ ...contractForm, partner_name: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Giá trị hợp đồng (VNĐ) *</label>
              <input
                type="number"
                required
                placeholder="VD: 150000000"
                value={contractForm.value}
                onChange={(e) => setContractForm({ ...contractForm, value: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-semibold"
              />
              {contractForm.value && (
                <p className="text-[11px] text-pastel-700 font-bold mt-1">
                  Định dạng chuẩn: {formatMoneyVN(contractForm.value)}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ngày bắt đầu hiệu lực</label>
              <input
                type="date"
                required
                value={contractForm.start_date}
                onChange={(e) => setContractForm({ ...contractForm, start_date: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ngày kết thúc (Hạn hợp đồng)</label>
              <input
                type="date"
                required
                value={contractForm.end_date}
                onChange={(e) => setContractForm({ ...contractForm, end_date: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-mono"
              />
            </div>
          </div>

          {/* Section: Nhập Điều Khoản & Điều Lệ Hợp Đồng */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-semibold text-slate-700">
                Các Điều Khoản & Điều Lệ Hợp Đồng *
              </label>
              <button
                type="button"
                onClick={() => setContractForm({ ...contractForm, terms: DEFAULT_TERMS })}
                className="text-[11px] font-bold text-pastel-700 hover:text-pastel-800 underline"
              >
                Nạp lại mẫu chuẩn
              </button>
            </div>
            <textarea
              rows={8}
              required
              value={contractForm.terms}
              onChange={(e) => setContractForm({ ...contractForm, terms: e.target.value })}
              placeholder="Nhập chi tiết các Điều khoản, Điều lệ, quyền và trách nhiệm của các bên..."
              className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-mono text-[11px] leading-relaxed bg-slate-50/50"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              * Điều khoản này sẽ được hiển thị đầy đủ và trang trọng khi xem hoặc in văn bản hợp đồng A4 (PDF).
            </p>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ghi chú bổ sung (nếu có)</label>
            <input
              type="text"
              placeholder="Tiến độ thanh toán, lưu ý bảo hành..."
              value={contractForm.notes}
              onChange={(e) => setContractForm({ ...contractForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsContractModalOpen(false)}
              className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition-all"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-pastel-600 hover:bg-pastel-700 text-white font-bold text-xs shadow-soft transition-all flex items-center gap-1.5"
            >
              <Plus size={15} />
              <span>Lưu Hợp Đồng</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Quản Lý Phụ Lục Hợp Đồng */}
      <Modal
        isOpen={Boolean(appendixContract)}
        onClose={() => setAppendixContract(null)}
        title={`Quản Lý Phụ Lục Hợp Đồng - ${appendixContract?.code || ''}`}
        maxWidth="max-w-2xl"
      >
        {appendixContract && (
          <div className="space-y-5 text-xs">
            {/* Header thông tin hợp đồng gốc */}
            <div className="p-3.5 bg-pastel-50/70 rounded-2xl border border-pastel-200/80 space-y-1">
              <h4 className="font-bold text-slate-800 text-sm">{appendixContract.title}</h4>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 text-xs">
                <span>Đối tác: <strong>{appendixContract.partner_name}</strong></span>
                <span>Giá trị gốc: <strong className="text-pastel-700">{formatMoneyVN(appendixContract.value)}</strong></span>
                <span>Thời hạn: <strong className="font-bold text-slate-700">{formatDateRangeVN(appendixContract.start_date, appendixContract.end_date)}</strong></span>
              </div>
            </div>

            {/* Danh sách phụ lục hiện có */}
            <div>
              <h5 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
                <ScrollText size={14} className="text-pastel-600" />
                <span>Danh Sách Phụ Lục Đã Ký Kết ({getAppendices(appendixContract).length})</span>
              </h5>

              {getAppendices(appendixContract).length === 0 ? (
                <div className="p-4 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200/60">
                  Hợp đồng này chưa có phụ lục bổ sung nào. Hãy thêm phụ lục mới bên dưới.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {getAppendices(appendixContract).map((app, index) => (
                    <div key={app.id || index} className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-pastel-700 bg-pastel-100/70 px-2 py-0.5 rounded text-[11px]">
                          {app.code}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">{formatDateVN(app.date)}</span>
                      </div>
                      <h6 className="font-bold text-slate-800 text-xs">{app.title}</h6>
                      {Number(app.adjustment_value) !== 0 && (
                        <p className="text-[11px] text-indigo-700 font-semibold">
                          Giá trị điều chỉnh: {Number(app.adjustment_value) > 0 ? '+' : ''}{formatMoneyVN(app.adjustment_value)}
                        </p>
                      )}
                      {app.content && (
                        <p className="text-slate-600 text-[11px] leading-relaxed bg-slate-50 p-2 rounded-lg whitespace-pre-wrap">
                          {app.content}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Form Thêm Phụ Lục Mới */}
            <form onSubmit={handleAddAppendix} className="pt-3 border-t border-slate-200 space-y-3">
              <h5 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <FilePlus size={14} className="text-pastel-600" />
                <span>Ký Kết Thêm Phụ Lục Bổ Sung Mới</span>
              </h5>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tên phụ lục hợp đồng *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Phụ lục 01: Gia hạn thời gian & nâng cấp gói dịch vụ"
                    value={appendixForm.title}
                    onChange={(e) => setAppendixForm({ ...appendixForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ngày ký kết phụ lục</label>
                  <input
                    type="date"
                    required
                    value={appendixForm.date}
                    onChange={(e) => setAppendixForm({ ...appendixForm, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Giá trị điều chỉnh (nếu có tăng/giảm chi phí - VNĐ)
                </label>
                <input
                  type="number"
                  placeholder="VD: 25000000 (nhập 0 nếu không thay đổi giá trị)"
                  value={appendixForm.adjustment_value}
                  onChange={(e) => setAppendixForm({ ...appendixForm, adjustment_value: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nội dung thỏa thuận phụ lục *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Ghi rõ nội dung điều chỉnh (gia hạn đến ngày nào, bổ sung hạng mục công việc gì...)"
                  value={appendixForm.content}
                  onChange={(e) => setAppendixForm({ ...appendixForm, content: e.target.value })}
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 text-xs leading-relaxed"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAppendixContract(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold text-xs"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAppendix}
                  className="px-5 py-2 bg-pastel-600 hover:bg-pastel-700 text-white rounded-xl font-bold text-xs shadow-soft transition-all disabled:opacity-50 flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>{isSubmittingAppendix ? 'Đang lưu...' : 'Thêm Phụ Lục'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      {/* Modal: Xem Dạng PDF (A4) Chuẩn Văn Bản Hợp Đồng Doanh Nghiệp */}
      <Modal
        isOpen={Boolean(previewContract)}
        onClose={() => setPreviewContract(null)}
        title="Xem Văn Bản Hợp Đồng (Chuẩn In Ấn & Xuất PDF Khổ A4)"
        maxWidth="max-w-3xl"
      >
        {previewContract && (
          <div className="space-y-4">
            {/* Vùng văn bản in A4 */}
            <div
              id="printable-contract"
              className="relative bg-white p-8 sm:p-10 border border-slate-200 rounded-2xl shadow-xs text-slate-900 space-y-6 print:p-0 print:border-none print:shadow-none overflow-hidden"
            >
              {/* Watermark nếu ở chế độ Demo */}
              {licenseInfo?.isDemo && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center select-none overflow-hidden z-10 opacity-20">
                  <div className="transform -rotate-45 text-3xl sm:text-4xl font-black text-rose-700 uppercase tracking-widest border-4 border-dashed border-rose-700 p-6 rounded-3xl text-center">
                    BẢN DÙNG THỬ (DEMO)<br />
                    <span className="text-xs sm:text-sm font-bold tracking-normal text-rose-600">OMNIASSETS - VUI LÒNG MUA BẢN QUYỀN ĐỂ BỎ WATERMARK</span>
                  </div>
                </div>
              )}

              {/* Quốc hiệu tiêu ngữ */}
              <div className="text-center space-y-1">
                <p className="font-bold text-xs uppercase tracking-widest text-slate-800">
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </p>
                <p className="text-xs font-semibold text-slate-700 underline underline-offset-4">
                  Độc lập - Tự do - Hạnh phúc
                </p>
                <div className="pt-4">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 uppercase tracking-tight">
                    HỢP ĐỒNG KINH TẾ & CUNG CẤP DỊCH VỤ
                  </h3>
                  <p className="text-xs font-mono text-slate-500 mt-1">
                    Số: <strong>{previewContract.code}</strong> • Ngày lập: {formatDateVN(previewContract.start_date)}
                  </p>
                </div>
              </div>

              {/* Căn cứ pháp lý */}
              <div className="text-slate-600 text-[11px] italic leading-relaxed space-y-1">
                <p>- Căn cứ Bộ luật Dân sự số 91/2015/QH13 được Quốc hội ban hành ngày 24/11/2015;</p>
                <p>- Căn cứ Luật Thương mại số 36/2005/QH11 được Quốc hội ban hành ngày 14/06/2005;</p>
                <p>- Căn cứ nhu cầu và khả năng thực tế của hai bên.</p>
              </div>

              {/* Thông tin Bên A & Bên B */}
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 border border-slate-100">
                  <p className="font-bold text-slate-900 uppercase text-[11px]">
                    BÊN A (BÊN SỬ DỤNG DỊCH VỤ / KHÁCH HÀNG):
                  </p>
                  <p className="text-slate-700">• Tên đơn vị: <strong>{previewContract.partner_name}</strong></p>
                  <p className="text-slate-700">• Đại diện: Ông/Bà Giám đốc đại diện</p>
                  <p className="text-slate-700">• Địa chỉ: Trụ sở đối tác</p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 border border-slate-100">
                  <p className="font-bold text-slate-900 uppercase text-[11px]">
                    BÊN B (BÊN CUNG CẤP DỊCH VỤ / ĐƠN VỊ THỰC HIỆN):
                  </p>
                  <p className="text-slate-700">• Tên đơn vị: <strong>CÔNG TY CỔ PHẦN CÔNG NGHỆ OMNI ASSETS</strong></p>
                  <p className="text-slate-700">• Đại diện: Ông Nguyễn Văn An - Giám đốc điều hành</p>
                  <p className="text-slate-700">• Địa chỉ: Tòa nhà Công Nghệ, TP. Hà Nội</p>
                </div>
              </div>

              {/* Tóm tắt giá trị & thời hạn */}
              <div className="p-3.5 bg-pastel-50/60 rounded-xl border border-pastel-200 text-xs space-y-1">
                <p className="font-bold text-slate-900 uppercase text-[11px]">NỘI DUNG VÀ GIÁ TRỊ HỢP ĐỒNG:</p>
                <p className="text-slate-700">• Tên gói hợp đồng: <strong className="text-slate-900">{previewContract.title}</strong></p>
                <p className="text-slate-700">
                  • Tổng giá trị hợp đồng: <strong className="text-pastel-800 text-sm">{formatMoneyVN(previewContract.value)}</strong>
                </p>
                <p className="text-slate-700">
                  • Thời hạn thực hiện: <strong className="font-bold text-slate-800">{formatDateRangeVN(previewContract.start_date, previewContract.end_date)}</strong>
                </p>
              </div>

              {/* Các điều khoản và điều lệ hợp đồng */}
              <div className="space-y-2 text-xs">
                <p className="font-bold text-slate-900 uppercase text-[11px] border-b pb-1">
                  CÁC ĐIỀU KHOẢN VÀ ĐIỀU LỆ HỢP ĐỒNG:
                </p>
                <div className="text-slate-700 leading-relaxed font-sans text-xs whitespace-pre-wrap pl-1">
                  {previewContract.terms || DEFAULT_TERMS}
                </div>
              </div>

              {/* Phụ lục hợp đồng đính kèm */}
              <div className="space-y-2 text-xs pt-2">
                <p className="font-bold text-slate-900 uppercase text-[11px] border-b pb-1 flex items-center justify-between">
                  <span>PHỤ LỤC HỢP ĐỒNG ĐÍNH KÈM:</span>
                  <span className="font-normal text-[11px] text-slate-500">
                    ({getAppendices(previewContract).length} phụ lục)
                  </span>
                </p>

                {getAppendices(previewContract).length === 0 ? (
                  <p className="text-slate-400 italic text-[11px]">Hợp đồng chưa có phụ lục bổ sung.</p>
                ) : (
                  <div className="space-y-2">
                    {getAppendices(previewContract).map((pl, idx) => (
                      <div key={idx} className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 space-y-1">
                        <div className="flex justify-between items-center text-[11px]">
                          <strong className="font-mono text-pastel-700">{pl.code}</strong>
                          <span className="font-mono text-slate-500">{formatDateVN(pl.date)}</span>
                        </div>
                        <p className="font-bold text-slate-800 text-xs">{pl.title}</p>
                        {Number(pl.adjustment_value) !== 0 && (
                          <p className="text-[11px] text-indigo-700 font-semibold">
                            Giá trị điều chỉnh: {Number(pl.adjustment_value) > 0 ? '+' : ''}{formatMoneyVN(pl.adjustment_value)}
                          </p>
                        )}
                        <p className="text-slate-600 text-[11px] whitespace-pre-wrap">{pl.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Phần chữ ký đại diện */}
              <div className="grid grid-cols-2 gap-6 text-center pt-8 pb-4">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900 text-xs uppercase">ĐẠI DIỆN BÊN A</p>
                  <p className="text-[10px] text-slate-400 italic">(Ký tên và đóng dấu)</p>
                  <div className="h-24 flex items-end justify-center">
                    <p className="font-bold text-slate-800 text-xs">{previewContract.partner_name}</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900 text-xs uppercase">ĐẠI DIỆN BÊN B</p>
                  <p className="text-[10px] text-slate-400 italic">(Ký tên và đóng dấu)</p>
                  <div className="h-24 flex items-end justify-center">
                    <p className="font-bold text-slate-800 text-xs">Nguyễn Văn An</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setPreviewContract(null)}
                className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold transition-all text-xs"
              >
                Đóng
              </button>
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-pastel-500 hover:bg-pastel-600 text-white rounded-xl text-xs font-bold shadow-soft flex items-center gap-2 transition-all active:scale-95"
              >
                <Printer size={15} />
                <span>In Hợp Đồng / Xuất PDF (Khổ A4)</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Lập Biên Bản Bàn Giao Mới */}
      <Modal
        isOpen={isHandoverModalOpen}
        onClose={() => setIsHandoverModalOpen(false)}
        title="Lập Biên Bản Bàn Giao / Thu Hồi Trang Thiết Bị"
      >
        <form onSubmit={handleCreateHandover} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Chọn thiết bị bàn giao *</label>
            <select
              required
              value={handoverForm.asset_id}
              onChange={(e) => setHandoverForm({ ...handoverForm, asset_id: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none bg-white text-slate-800 font-medium"
            >
              <option value="">-- Chọn tài sản / thiết bị --</option>
              {assets.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.code}] {a.name} ({a.category})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nhân sự tiếp nhận *</label>
              <select
                required
                value={handoverForm.user_id}
                onChange={(e) => setHandoverForm({ ...handoverForm, user_id: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none bg-white text-slate-800 font-medium"
              >
                <option value="">-- Chọn người nhận --</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Loại biên bản</label>
              <select
                value={handoverForm.type}
                onChange={(e) => setHandoverForm({ ...handoverForm, type: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none bg-white text-slate-800 font-medium"
              >
                <option value="HANDOVER">Bàn giao sử dụng</option>
                <option value="RETURN">Thu hồi tài sản về kho</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ngày lập biên bản</label>
            <input
              type="date"
              required
              value={handoverForm.handover_date}
              onChange={(e) => setHandoverForm({ ...handoverForm, handover_date: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Hiện trạng trang thiết bị khi bàn giao</label>
            <textarea
              rows={2}
              required
              value={handoverForm.condition}
              onChange={(e) => setHandoverForm({ ...handoverForm, condition: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Ghi chú bổ sung</label>
            <input
              type="text"
              placeholder="VD: Bàn giao kèm chuột không dây, túi chống sốc..."
              value={handoverForm.notes}
              onChange={(e) => setHandoverForm({ ...handoverForm, notes: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-pastel-400 outline-none text-slate-800"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsHandoverModalOpen(false)}
              className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition-all"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-pastel-600 hover:bg-pastel-700 text-white font-bold text-xs shadow-soft transition-all flex items-center gap-1.5"
            >
              <Plus size={15} />
              <span>Tạo Biên Bản</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Xem & In Biên Bản Bàn Giao Chuẩn Doanh Nghiệp A4 */}
      <Modal
        isOpen={Boolean(previewHandover)}
        onClose={() => setPreviewHandover(null)}
        title="Mẫu Biên Bản Bàn Giao Trang Thiết Bị (Chuẩn In Ấn Khổ A4)"
        maxWidth="max-w-2xl"
      >
        {previewHandover && (
          <div className="space-y-4">
            {/* Khung biên bản chuẩn văn bản A4 */}
            <div
              id="printable-handover"
              className="relative bg-white p-8 border border-slate-200 rounded-2xl shadow-xs text-slate-900 space-y-5 print:p-0 print:border-none print:shadow-none overflow-hidden"
            >
              {/* Watermark nếu ở chế độ Demo */}
              {licenseInfo?.isDemo && (
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center select-none overflow-hidden z-10 opacity-20">
                  <div className="transform -rotate-45 text-3xl sm:text-4xl font-black text-rose-700 uppercase tracking-widest border-4 border-dashed border-rose-700 p-6 rounded-3xl text-center">
                    BẢN DÙNG THỬ (DEMO)<br />
                    <span className="text-xs sm:text-sm font-bold tracking-normal text-rose-600">OMNIASSETS - VUI LÒNG MUA BẢN QUYỀN ĐỂ BỎ WATERMARK</span>
                  </div>
                </div>
              )}

              {/* Quốc hiệu tiêu ngữ */}
              <div className="text-center space-y-1">
                <p className="font-bold text-xs uppercase tracking-widest text-slate-800">
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </p>
                <p className="text-xs font-semibold text-slate-700 underline underline-offset-4">
                  Độc lập - Tự do - Hạnh phúc
                </p>
                <div className="pt-4">
                  <h3 className="text-lg font-bold text-slate-900 uppercase tracking-tight">
                    BIÊN BẢN BÀN GIAO TRANG THIẾT BỊ LÀM VIỆC
                  </h3>
                  <p className="text-xs font-mono text-slate-500 mt-1">Mã văn bản: {previewHandover.code}</p>
                </div>
              </div>

              {/* Nội dung chi tiết */}
              <div className="text-xs leading-relaxed space-y-3 pt-2 text-slate-800">
                <p>
                  Hôm nay, ngày <span className="font-bold">{formatDateVN(previewHandover.handover_date)}</span>, tại văn phòng công ty, chúng tôi gồm có:
                </p>

                <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 border border-slate-100">
                  <p className="font-bold text-slate-900 uppercase text-[11px]">
                    I. ĐẠI DIỆN BÊN GIAO (BỘ PHẬN IT / QUẢN LÝ TÀI SẢN):
                  </p>
                  <p className="text-slate-700">
                    • Họ và tên: <strong>Nguyễn Văn An</strong> - Chức vụ: Quản trị hệ thống & Trang thiết bị
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl space-y-1 border border-slate-100">
                  <p className="font-bold text-slate-900 uppercase text-[11px]">
                    II. ĐẠI DIỆN BÊN NHẬN (NHÂN SỰ TIẾP NHẬN):
                  </p>
                  <p className="text-slate-700">• Họ và tên: <strong>{previewHandover.user_name}</strong></p>
                  <p className="text-slate-700">• Bộ phận công tác: <strong>{previewHandover.user_department}</strong></p>
                </div>

                <div className="pt-2">
                  <p className="font-bold text-slate-900 uppercase text-[11px]">III. NỘI DUNG BÀN GIAO:</p>
                  <p className="mt-1 text-slate-700">
                    Bên Giao bàn giao cho Bên Nhận trang thiết bị phục vụ công tác chuyên môn theo bảng kê:
                  </p>
                  <div className="mt-2 p-3.5 bg-pastel-50/60 rounded-xl border border-pastel-200">
                    <ul className="space-y-1.5 pl-1">
                      <li>• Tên trang thiết bị: <strong className="text-slate-900">{previewHandover.asset_name}</strong></li>
                      <li>• Mã quản lý nội bộ: <strong className="font-mono text-pastel-800">{previewHandover.asset_code || `TS-QC-${getCurrentFinanceYear()}`}</strong></li>
                      <li>• Tình trạng kỹ thuật: <span className="text-slate-700">{previewHandover.condition}</span></li>
                    </ul>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 italic pt-2 leading-relaxed">
                  Bên Nhận cam kết sử dụng trang thiết bị đúng mục đích công việc, bảo quản cẩn thận, không tự ý chuyển nhượng và hoàn trả lại khi có quyết định điều chuyển hoặc chấm dứt hợp đồng lao động.
                </p>

                {/* Phần chữ ký đại diện */}
                <div className="grid grid-cols-2 gap-4 text-center pt-8 pb-4">
                  <div className="space-y-1">
                    <p className="font-bold text-slate-900">ĐẠI DIỆN BÊN GIAO</p>
                    <p className="text-[10px] text-slate-400 italic">(Ký và ghi rõ họ tên)</p>
                    <div className="h-20 flex items-end justify-center">
                      <p className="font-bold text-slate-800">Nguyễn Văn An</p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="font-bold text-slate-900">ĐẠI DIỆN BÊN NHẬN</p>
                    <p className="text-[10px] text-slate-400 italic">(Ký và ghi rõ họ tên)</p>
                    <div className="h-20 flex items-end justify-center">
                      <p className="font-bold text-slate-800">{previewHandover.user_name}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Print Action button */}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setPreviewHandover(null)}
                className="px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold transition-all text-xs"
              >
                Đóng
              </button>
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-pastel-500 hover:bg-pastel-600 text-white rounded-xl text-xs font-bold shadow-soft flex items-center gap-2 transition-all active:scale-95"
              >
                <Printer size={15} />
                <span>In Biên Bản (Khổ A4)</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ================= MODAL 1: AI HỌC MÔ HÌNH HỢP ĐỒNG / BIÊN BẢN ================= */}
      <Modal
        isOpen={isLearnModalOpen}
        onClose={() => {
          if (!isLearning) setIsLearnModalOpen(false);
        }}
        title="🧠 AI Học & Mô Hình Hóa Mẫu Hợp Đồng / Biên Bản"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-5 text-xs">
          {/* Header Explanation */}
          <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-start gap-2.5">
            <Sparkles size={17} className="text-indigo-600 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-bold text-slate-800 text-xs">
                Nhập văn bản mẫu để huấn luyện mô hình cho Google Gemini AI
              </p>
              <p className="text-slate-600 leading-relaxed text-[11px]">
                AI sẽ đọc hiểu và tự động bóc tách cấu trúc (tiêu đề, căn cứ, điều khoản, biến số). Sau đó, khi cần làm hợp đồng, AI sẽ đối chiếu để tự động viết văn bản!
              </p>
            </div>
          </div>

          {learnedSuccessInfo ? (
            /* Khi học thành công */
            <div className="space-y-4 p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200 animate-fade-in">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <span>AI Đã Học Và Chuẩn Hóa Thành Công Mẫu Hợp Đồng!</span>
              </div>

              <div className="bg-white p-3.5 rounded-xl border border-emerald-200/80 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Tên mẫu:</span>
                  <span className="font-bold text-slate-900">{learnedSuccessInfo.title}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Phân loại:</span>
                  <span className="font-bold text-indigo-700">{learnedSuccessInfo.category_name}</span>
                </div>
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-400 block mb-1">Tóm tắt mô hình:</span>
                  <p className="text-slate-700 italic text-[11px] leading-relaxed">
                    "{learnedSuccessInfo.summary}"
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setLearnedSuccessInfo(null);
                    setIsLearnModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-white text-slate-700 font-semibold border border-slate-200 text-xs"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsLearnModalOpen(false);
                    handleUseTemplateToDraft(learnedSuccessInfo);
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-soft text-xs"
                >
                  <Wand2 size={14} />
                  <span>Dùng Mẫu Này Soạn Thảo Ngay</span>
                </button>
              </div>
            </div>
          ) : (
            /* Form Nhập File và Nội Dung */
            <form onSubmit={handleLearnContract} className="space-y-3.5">
              {/* File Upload Box */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  1. Tải lên tệp hợp đồng mẫu (.txt, .md, .docx, .doc)
                </label>
                <div className="border-2 border-dashed border-pastel-300 hover:border-indigo-400 rounded-2xl p-3 text-center bg-slate-50/50 hover:bg-indigo-50/20 transition-all cursor-pointer relative">
                  <input
                    type="file"
                    accept=".txt,.md,.doc,.docx"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div className="flex flex-col items-center gap-1 pointer-events-none">
                    <FileUp size={20} className="text-indigo-600" />
                    <span className="font-bold text-slate-800 text-xs">
                      {learnForm.fileName ? `Đã chọn: ${learnForm.fileName}` : 'Nhấn để chọn tệp hoặc kéo thả file vào đây'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Hỗ trợ văn bản hợp đồng, biên bản bàn giao, thỏa thuận hợp tác
                    </span>
                  </div>
                </div>
              </div>

              {/* Textarea Paste */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-semibold text-slate-700">
                    2. Hoặc dán trực tiếp toàn bộ nội dung hợp đồng mẫu *
                  </label>
                  {learnForm.rawContent && (
                    <span className="text-[10px] text-slate-400 font-mono">
                      {learnForm.rawContent.length} ký tự
                    </span>
                  )}
                </div>
                <textarea
                  rows={4}
                  required
                  value={learnForm.rawContent}
                  onChange={(e) => setLearnForm({ ...learnForm, rawContent: e.target.value })}
                  placeholder="Dán toàn bộ văn bản hợp đồng mẫu vào đây (bao gồm tiêu ngữ, các điều khoản, quy định nghiệm thu, điều khoản thanh toán, bảo hành...)..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-400 outline-none text-slate-800 font-mono text-[11px] leading-relaxed bg-slate-50/30 min-h-[90px] max-h-[160px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tên mẫu gợi ý (Tùy chọn)</label>
                  <input
                    type="text"
                    placeholder="VD: Hợp Đồng Thuê Máy Móc IT Văn Phòng"
                    value={learnForm.titleHint}
                    onChange={(e) => setLearnForm({ ...learnForm, titleHint: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-400 outline-none text-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phân loại mẫu</label>
                  <select
                    value={learnForm.categoryHint}
                    onChange={(e) => setLearnForm({ ...learnForm, categoryHint: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-400 outline-none text-slate-800 bg-white text-xs"
                  >
                    <option value="Hợp Đồng Dịch Vụ">Hợp Đồng Dịch Vụ</option>
                    <option value="Hợp Đồng Thuê Tài Sản">Hợp Đồng Thuê Tài Sản / Thiết Bị</option>
                    <option value="Biên Bản Bàn Giao">Biên Bản Bàn Giao</option>
                    <option value="Hợp Đồng Lao Động">Hợp Đồng Lao Động / NDA</option>
                    <option value="Hợp Đồng Mua Bán">Hợp Đồng Mua Bán / Cung Cấp</option>
                    <option value="Phụ Lục Hợp Đồng">Phụ Lục Hợp Đồng</option>
                  </select>
                </div>
              </div>

              {/* Action buttons sticky at bottom of modal body */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5 sticky bottom-0 bg-white/95 backdrop-blur-xs py-2 -mx-1 px-1">
                <button
                  type="button"
                  disabled={isLearning}
                  onClick={() => setIsLearnModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold text-xs"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isLearning}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold shadow-soft flex items-center gap-2 active:scale-95 disabled:opacity-50 text-xs"
                >
                  {isLearning ? (
                    <>
                      <BrainCircuit size={15} className="animate-spin" />
                      <span>AI Đang Phân Tích & Học Mẫu...</span>
                    </>
                  ) : (
                    <>
                      <Zap size={15} />
                      <span>Bắt Đầu Cho AI Học Mẫu Này</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </Modal>

      {/* ================= MODAL 2: SOẠN THẢO HỢP ĐỒNG BẰNG AI ================= */}
      <Modal
        isOpen={isAiDraftModalOpen}
        onClose={() => {
          if (!isDrafting) setIsAiDraftModalOpen(false);
        }}
        title="✨ Soạn Thảo Hợp Đồng Tự Động Bằng AI (Từ Mẫu Đã Học)"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleGenerateContract} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 flex items-center gap-2.5">
            <Wand2 size={18} className="text-amber-600 shrink-0" />
            <p className="text-amber-900 leading-relaxed text-[11px]">
              Chỉ cần chọn <strong>loại hợp đồng đã học</strong> và nhập yêu cầu của khách hàng. 
              Google Gemini sẽ tự động lồng ghép chính xác các điều khoản, thỏa thuận riêng và hoàn thiện hợp đồng ngay lập tức!
            </p>
          </div>

          {/* Chọn mẫu hợp đồng đã học */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Chọn mẫu hợp đồng / biên bản đã học làm cơ sở *
            </label>
            <select
              required
              value={draftForm.templateId}
              onChange={(e) => setDraftForm({ ...draftForm, templateId: e.target.value })}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none bg-white text-slate-800 font-medium"
            >
              <option value="">-- Chọn mô hình hợp đồng mẫu --</option>
              {aiTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  [{t.category_name}] {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tên đối tác / Khách hàng (Bên B) *
              </label>
              <input
                type="text"
                required
                placeholder="VD: Công ty TNHH Giải Pháp Công Nghệ XYZ"
                value={draftForm.partner_name}
                onChange={(e) => setDraftForm({ ...draftForm, partner_name: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Người đại diện pháp luật & Chức vụ
              </label>
              <input
                type="text"
                placeholder="VD: Ông Nguyễn Văn A - Giám đốc"
                value={draftForm.representative}
                onChange={(e) => setDraftForm({ ...draftForm, representative: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Giá trị hợp đồng (VNĐ)</label>
              <input
                type="number"
                placeholder="VD: 150000000"
                value={draftForm.value}
                onChange={(e) => setDraftForm({ ...draftForm, value: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800 font-semibold"
              />
              {draftForm.value && (
                <p className="text-[10px] text-pastel-700 font-bold mt-1">
                  {formatMoneyVN(draftForm.value)}
                </p>
              )}
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ngày bắt đầu</label>
              <input
                type="date"
                value={draftForm.start_date}
                onChange={(e) => setDraftForm({ ...draftForm, start_date: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ngày kết thúc</label>
              <input
                type="date"
                value={draftForm.end_date}
                onChange={(e) => setDraftForm({ ...draftForm, end_date: e.target.value })}
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800 font-mono"
              />
            </div>
          </div>

          {/* Yêu cầu đặc thù của khách */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Các yêu cầu đặc thù / Thỏa thuận riêng của khách hàng
            </label>
            <textarea
              rows={3}
              value={draftForm.custom_requirements}
              onChange={(e) => setDraftForm({ ...draftForm, custom_requirements: e.target.value })}
              placeholder="VD: Khách hàng yêu cầu hỗ trợ kỹ thuật bảo hành đổi máy trong 4 giờ, thanh toán chia làm 3 đợt, cung cấp hóa đơn VAT điện tử, cam kết bảo mật thông tin nội bộ..."
              className="w-full p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-amber-400 outline-none text-slate-800 leading-relaxed bg-slate-50/50"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              * AI sẽ tự động phân tích và viết thêm các điều khoản cam kết này vào hợp đồng một cách chặt chẽ.
            </p>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isDrafting}
              onClick={() => setIsAiDraftModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isDrafting}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold shadow-soft flex items-center gap-2 active:scale-95 disabled:opacity-50"
            >
              {isDrafting ? (
                <>
                  <Wand2 size={15} className="animate-spin" />
                  <span>AI Đang Xây Dựng Hợp Đồng...</span>
                </>
              ) : (
                <>
                  <Sparkles size={15} />
                  <span>⚡ Tạo Hợp Đồng Bằng AI</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* ================= MODAL 3: XEM CHI TIẾT MẪU HỢP ĐỒNG ĐÃ HỌC ================= */}
      <Modal
        isOpen={Boolean(previewTemplate)}
        onClose={() => setPreviewTemplate(null)}
        title={previewTemplate ? `Mẫu Tri Thức: ${previewTemplate.title}` : ''}
        maxWidth="max-w-2xl"
      >
        {previewTemplate && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200 text-xs">
                {previewTemplate.category_name}
              </span>
              <span className="text-slate-400 font-mono text-[11px]">
                Mã: {previewTemplate.id}
              </span>
            </div>

            <div>
              <p className="font-bold text-slate-800 text-xs mb-1">Tóm tắt mục đích & phạm vi:</p>
              <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                {previewTemplate.summary || 'Chưa có tóm tắt.'}
              </p>
            </div>

            <div>
              <p className="font-bold text-slate-800 text-xs mb-1">Cấu trúc các điều khoản mẫu:</p>
              <pre className="p-3.5 bg-slate-900 text-slate-100 rounded-xl overflow-x-auto font-mono text-[11px] max-h-72 leading-relaxed whitespace-pre-wrap">
                {previewTemplate.sample_content}
              </pre>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => {
                  const tpl = previewTemplate;
                  setPreviewTemplate(null);
                  handleUseTemplateToDraft(tpl);
                }}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-soft"
              >
                <Wand2 size={14} />
                <span>Dùng Mẫu Này Soạn Thảo Hợp Đồng</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
