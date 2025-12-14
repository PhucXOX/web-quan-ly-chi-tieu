import React, { useState, useMemo, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { 
  LayoutDashboard, 
  Settings, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  ArrowLeft, 
  Calculator, 
  Tag, 
  Box,
  ChevronDown,
  Menu,
  X
} from 'lucide-react';

/**
 * UTILS & CONSTANTS
 */
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('vi-VN').format(amount);
};

// Custom Card Component
const Card = ({ children, className = "" }) => (
  <div className={`bg-white rounded-lg shadow-sm border border-slate-200 ${className}`}>
    {children}
  </div>
);

// Input Component
const Input = ({ label, ...props }) => (
  <div className="flex flex-col gap-1 mb-3">
    {label && <label className="text-xs font-semibold text-slate-500 uppercase">{label}</label>}
    <input 
      className="border border-slate-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700"
      {...props}
    />
  </div>
);

/**
 * MAIN APP COMPONENT
 */
export default function App() {
  // State
  const [items, setItems] = useState([]); 
  const [categories, setCategories] = useState([]); 
  const [units, setUnits] = useState([]); 
  const [totalBudget, setTotalBudget] = useState(20000000); 
  
  // Trạng thái Loading
  const [isLoading, setIsLoading] = useState(true); 
  
  // Navigation State
  const [currentView, setCurrentView] = useState('dashboard'); // dashboard, categories, units, edit-item
  const [editingItem, setEditingItem] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // --- HÀM TẢI DỮ LIỆU TỪ BACKEND (COMMIT 3: Tích hợp GET API) ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);

        // Gọi đồng thời 3 API GET để tải dữ liệu ban đầu
        const [itemsRes, categoriesRes, unitsRes] = await Promise.all([
          fetch('/api/items'),
          fetch('/api/categories'),
          fetch('/api/units')
        ]);

        if (!itemsRes.ok || !categoriesRes.ok || !unitsRes.ok) {
            throw new Error("Failed to fetch initial data");
        }

        const itemsData = await itemsRes.json();
        const categoriesData = await categoriesRes.json();
        const unitsData = await unitsRes.json(); 

        setItems(itemsData);
        setCategories(categoriesData);
        // Giả định Backend trả về [{id: 1, name: 'vé'}, ...] và ta chỉ cần mảng tên
        setUnits(unitsData.map(u => u.name)); 
        
      } catch (error) {
        console.error("Lỗi khi tải dữ liệu từ server:", error);
        // Có thể set state lỗi để hiển thị trên UI
      } finally {
        setIsLoading(false); // Kết thúc trạng thái tải
      }
    };

    fetchData();
  }, []); 
  
  // Derived Statistics (Tính toán thống kê)
  const stats = useMemo(() => {
    const totalSpending = items.reduce((sum, item) => sum + (item.quantity * item.price), 0);
    const balance = totalBudget - totalSpending;
    
    // Group by category
    const categoryBreakdown = categories.map(cat => {
      const catTotal = items
        .filter(i => i.category === cat.name)
        .reduce((sum, i) => sum + (i.quantity * i.price), 0);
      return {
        ...cat,
        value: catTotal,
        percentage: totalSpending > 0 ? ((catTotal / totalSpending) * 100).toFixed(1) : 0
      };
    }).filter(c => c.value > 0);

    return { totalSpending, balance, categoryBreakdown };
  }, [items, totalBudget, categories]);

  
  // --- HÀM XỬ LÝ SỬA KHOẢN CHI (COMMIT 5: Tích hợp API PUT) ---
  const handleUpdateItem = async (id, field, value) => {
    // 1. Tìm và tạo bản sao đối tượng cần cập nhật
    const updatedItem = items.find(item => item.id === id);
    if (!updatedItem) return;
    
    const newItem = { ...updatedItem, [field]: value };

    // 2. Cập nhật State tạm thời (Optimistic UI - Cập nhật giao diện ngay lập tức)
    setItems(prev => prev.map(item => 
      item.id === id ? newItem : item
    ));

    // 3. Gửi yêu cầu PUT lên Backend
    try {
      const response = await fetch(`/api/items/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newItem),
      });

      if (!response.ok) {
        throw new Error('Failed to update item via API');
      }

      // Cập nhật form chỉnh sửa chi tiết (nếu đang mở)
      if (editingItem && editingItem.id === id) {
        setEditingItem(newItem);
      }

    } catch (error) {
      console.error("Lỗi khi cập nhật khoản chi:", error);
      alert("Không thể cập nhật khoản chi. Vui lòng kiểm tra Server.");
      // TODO: Nếu lỗi xảy ra, có thể revert lại state cũ (Rollback)
    }
  };
  
  // --- HÀM XỬ LÝ THÊM KHOẢN CHI (COMMIT 4: Tích hợp API POST) ---
  const handleAddItem = async () => {
    // 1. Chuẩn bị dữ liệu gửi đi (Không có ID vì Backend sẽ sinh)
    const newItemPayload = {
      description: 'Chi tiêu mới',
      category: categories[0]?.name || 'Khác',
      unit: units[0] || '',
      quantity: 1,
      price: 0
    };

    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newItemPayload),
      });

      if (!response.ok) {
        // Nếu Server báo lỗi
        throw new Error('Failed to add item via API. Server response not ok.');
      }

      const addedItem = await response.json(); // Backend trả về đối tượng đã thêm, có ID

      // 2. Cập nhật State bằng dữ liệu mới từ Backend (có ID thật)
      setItems(prev => [...prev, addedItem]);
      
      // 3. Chuyển sang chế độ chỉnh sửa chi tiết
      setEditingItem(addedItem);
      setCurrentView('edit-item');
      
    } catch (error) {
      console.error("Lỗi khi thêm khoản chi:", error);
      alert("Không thể thêm khoản chi mới. Vui lòng kiểm tra Server Backend.");
    }
  };

  // --- HÀM XỬ LÝ XÓA KHOẢN CHI (COMMIT 5: Tích hợp API DELETE) ---
  const handleDeleteItem = async (id) => {
    if(!window.confirm('Bạn có chắc muốn xóa khoản chi này?')) {
      return;
    }

    // Lấy item để rollback nếu cần
    const itemToDelete = items.find(i => i.id === id);
    if (!itemToDelete) return;
    
    // 1. Xóa trong State tạm thời (Optimistic UI)
    setItems(prev => prev.filter(i => i.id !== id));

    // 2. Gửi yêu cầu DELETE lên Backend
    try {
      const response = await fetch(`/api/items/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete item via API');
      }

      // Đảm bảo không còn ở chế độ chỉnh sửa item đã bị xóa
      if (editingItem && editingItem.id === id) {
          setEditingItem(null);
          setCurrentView('dashboard');
      }
      
    } catch (error) {
      console.error("Lỗi khi xóa khoản chi:", error);
      alert("Không thể xóa khoản chi. Vui lòng kiểm tra Server.");
      // TODO: Nếu lỗi, có thể thông báo và hoàn nguyên (revert) state
      setItems(prev => [...prev, itemToDelete].sort((a, b) => a.id - b.id)); // Rollback (tạm thời)
    }
  };

  const navigateTo = (view) => {
    setCurrentView(view);
    setIsMobileMenuOpen(false);
  };

  // --- SUB-COMPONENTS (Views) ---

  const Sidebar = () => (
    <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 md:static md:block shrink-0`}>
      <div className="p-6 font-bold text-2xl tracking-wider text-emerald-400 border-b border-slate-700 flex justify-between items-center">
        <span>QUẢN LÝ CHI</span>
        <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-slate-400">
          <X size={24} />
        </button>
      </div>
      <nav className="mt-6 flex flex-col gap-2 px-4">
        <button 
          onClick={() => navigateTo('dashboard')}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'dashboard' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <LayoutDashboard size={20} /> Tổng quan
        </button>
        
        <div className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase mt-4">Cấu hình</div>
        
        <button 
          onClick={() => navigateTo('categories')}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'categories' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <Tag size={20} /> Phân loại
        </button>
        
        <button 
          onClick={() => navigateTo('units')}
          className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${currentView === 'units' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <Box size={20} /> Đơn vị tính
        </button>

        	<div className="px-4 py-2 text-xs font-semibold text-slate-500 uppercase mt-4">Tác vụ</div>

        	<button 
        	onClick={handleAddItem}
        	className="flex items-center gap-3 px-4 py-3 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        	>
        	<Plus size={20} /> Thêm khoản chi
        	</button>
      </nav>
    </div>
  );

  // VIEW: DASHBOARD (The Replice of the Image)
  const DashboardView = () => (
    <div className="space-y-6 animate-fade-in">
      {/* Header Section */}
      <div className="bg-slate-800 text-white p-4 rounded-t-lg shadow-lg flex justify-between items-center">
        <h2 className="font-bold text-lg uppercase tracking-wide">Ngân Sách & Chi Tiêu</h2>
        <div className="text-xs text-slate-300">Cập nhật lần cuối: Hôm nay</div>
      </div>

      {/* Summary Stats Area */}
      <div className="bg-white p-6 rounded-b-lg shadow-sm border-x border-b border-slate-200">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Big Numbers */}
          <div className="bg-emerald-50/50 p-6 rounded-xl flex flex-col justify-center space-y-4 border border-emerald-100">
            <div className="text-center">
              <div className="text-slate-500 font-medium mb-1">Tổng ngân sách</div>
              <input 
                type="number" 
                value={totalBudget} 
                onChange={(e) => setTotalBudget(Number(e.target.value))}
                className="text-3xl font-bold text-red-500 bg-transparent text-center w-full focus:outline-none focus:border-b border-red-200"
              />
            </div>
            <div className="text-center">
              <div className="text-slate-500 font-medium mb-1">Tổng chi tiêu</div>
              <div className="text-3xl font-bold text-slate-700">{formatCurrency(stats.totalSpending)}</div>
            </div>
            <div className="text-center pt-2 border-t border-emerald-200">
              <div className="text-slate-500 font-medium mb-1">Khoản dư/thiếu</div>
              <div className={`text-2xl font-bold ${stats.balance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrency(stats.balance)}
              </div>
            </div>
          </div>

          {/* Breakdown List */}
          <div className="flex flex-col justify-center">
            <h3 className="text-sm font-bold text-slate-700 uppercase mb-4 border-b pb-2">Phân bổ chi tiêu</h3>
            <div className="space-y-3">
              {stats.categoryBreakdown.map((cat) => (
                <div key={cat.id} className="flex items-center text-sm">
                  <div className="w-24 font-medium text-slate-700">{cat.name}</div>
                  <div className="w-16 text-right px-2 py-1 rounded bg-opacity-20 font-bold text-xs" style={{backgroundColor: cat.color + '33', color: 'black'}}>
                    {cat.percentage}%
                  </div>
                  <div className="flex-1 text-right font-mono text-slate-600">
                    {formatCurrency(cat.value)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Pie Chart */}
          <div className="h-64 flex items-center justify-center">
               <ResponsiveContainer width="100%" height="100%">
                 <PieChart>
                   <Pie
                     data={stats.categoryBreakdown}
                     cx="50%"
                     cy="50%"
                     innerRadius={40}
                     outerRadius={80}
                     paddingAngle={5}
                     dataKey="value"
                   >
                     {stats.categoryBreakdown.map((entry, index) => (
                       <Cell key={`cell-${index}`} fill={entry.color} />
                     ))}
                   </Pie>
                   <RechartsTooltip formatter={(value) => formatCurrency(value)} />
                   <Legend layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{fontSize: '12px'}} />
                 </PieChart>
               </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Main Detail Table */}
      <Card className="overflow-hidden">
        <div className="bg-emerald-800 text-white p-3 font-bold flex justify-between items-center">
          <span>BẠN CẦN CHI TIÊU NHỮNG GÌ?</span>
          <button 
            onClick={handleAddItem}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 rounded text-xs flex items-center gap-1"
          >
            <Plus size={14} /> Thêm dòng
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-white uppercase bg-emerald-700">
              <tr>
                <th className="px-4 py-3 min-w-[200px]">Mô tả</th>
                <th className="px-4 py-3">Phân loại</th>
                <th className="px-4 py-3">Đơn vị</th>
                <th className="px-4 py-3 text-right">Số lượng</th>
                <th className="px-4 py-3 text-right">Giá</th>
                <th className="px-4 py-3 text-right">Tổng tiền</th>
                <th className="px-4 py-3 text-center">Tác vụ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const categoryColor = categories.find(c => c.name === item.category)?.color || '#ccc';
                return (
                  <tr key={item.id} className="hover:bg-slate-50 group">
                    <td className="px-4 py-2">
                      <input 
                        type="text" 
                        value={item.description}
                        onChange={(e) => handleUpdateItem(item.id, 'description', e.target.value)}
                        className="w-full bg-transparent border-b border-transparent focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{backgroundColor: categoryColor}}></div>
                        <select 
                          value={item.category}
                          onChange={(e) => handleUpdateItem(item.id, 'category', e.target.value)}
                          className="bg-transparent focus:outline-none text-slate-600"
                        >
                          {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                    </td>
                    <td className="px-4 py-2">
                        <select 
                          value={item.unit}
                          onChange={(e) => handleUpdateItem(item.id, 'unit', e.target.value)}
                          className="bg-transparent focus:outline-none text-slate-600 w-full"
                        >
                          {units.map(u => <option key={u} value={u}>{u}</option>)}
                        </select>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input 
                        type="number" 
                        value={item.quantity}
                        onChange={(e) => handleUpdateItem(item.id, 'quantity', Number(e.target.value))}
                        className="w-16 text-right bg-emerald-50/50 rounded px-1 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <input 
                        type="number" 
                        value={item.price}
                        onChange={(e) => handleUpdateItem(item.id, 'price', Number(e.target.value))}
                        className="w-24 text-right bg-emerald-50/50 rounded px-1 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-slate-700">
                      {formatCurrency(item.quantity * item.price)}
                    </td>
                    <td className="px-4 py-2 text-center">
                      <div className="flex justify-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => { setEditingItem(item); setCurrentView('edit-item'); }}
                          className="text-blue-500 hover:bg-blue-50 p-1 rounded"
                          title="Chỉnh sửa chi tiết"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-red-500 hover:bg-red-50 p-1 rounded"
                          title="Xóa"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {/* Totals Row */}
              <tr className="bg-emerald-50 font-bold text-slate-800">
                <td colSpan="5" className="px-4 py-3 text-right">TỔNG CỘNG</td>
                <td className="px-4 py-3 text-right">{formatCurrency(stats.totalSpending)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );

  // VIEW: EDIT CATEGORIES
  const CategoriesView = () => {
    // Tạm thời giữ nguyên logic local state, sẽ tích hợp API ở Commit 6
    const [newCat, setNewCat] = useState('');
    const [newColor, setNewColor] = useState('#000000');

    const addCategory = () => {
      if (!newCat) return;
      setCategories([...categories, { id: Date.now(), name: newCat, color: newColor }]);
      setNewCat('');
    };

    const removeCategory = (id) => {
      setCategories(categories.filter(c => c.id !== id));
    };

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <Tag className="text-emerald-600" /> Quản Lý Phân Loại
          
        </h2>
        <Card className="p-6">
          <div className="flex gap-4 mb-6 items-end">
            <div className="flex-1">
              <label className="text-sm font-medium text-slate-600">Tên phân loại mới</label>
              <input 
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="w-full border p-2 rounded mt-1"
                placeholder="Ví dụ: Mua sắm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-600">Màu sắc</label>
              <input 
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="h-10 w-20 block mt-1 cursor-pointer rounded border"
              />
            </div>
            <button 
              onClick={addCategory}
              className="bg-emerald-600 text-white px-4 py-2 rounded h-10 hover:bg-emerald-700"
            >
              Thêm
            </button>
          </div>

          <div className="space-y-2">
            {categories.map((cat) => (
              <div key={cat.id} className="flex items-center justify-between p-3 bg-slate-50 rounded border hover:bg-white hover:shadow-sm transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full shadow-sm" style={{backgroundColor: cat.color}}></div>
                  <span className="font-medium text-slate-700">{cat.name}</span>
                </div>
                <button onClick={() => removeCategory(cat.id)} className="text-red-400 hover:text-red-600">
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  };

  // VIEW: EDIT UNITS
  const UnitsView = () => {
    // Tạm thời giữ nguyên logic local state, sẽ tích hợp API ở Commit 6
    const [newUnit, setNewUnit] = useState('');

    const addUnit = () => {
      if(!newUnit || units.includes(newUnit)) return;
      setUnits([...units, newUnit]);
      setNewUnit('');
    };

    const removeUnit = (unitToRemove) => {
      setUnits(units.filter(u => u !== unitToRemove));
    };

    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
        	<h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
        	<Box className="text-emerald-600" /> Quản Lý Đơn Vị Tính
        	</h2>
        <Card className="p-6">
          <div className="flex gap-4 mb-6">
              <input 
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="flex-1 border p-2 rounded"
                placeholder="Nhập tên đơn vị mới (VD: lít, kg, giờ...)"
              />
              <button 
                onClick={addUnit}
                className="bg-emerald-600 text-white px-6 py-2 rounded hover:bg-emerald-700"
              >
                Thêm
              </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {units.map((unit) => (
              <div key={unit} className="flex items-center justify-between p-3 bg-slate-50 rounded border group">
                <span className="text-slate-700">{unit}</span>
                <button onClick={() => removeUnit(unit)} className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    );
  };

  // VIEW: EDIT ITEM DETAIL (Quantity & Price Focus)
  const ItemEditView = () => {
    if (!editingItem) return <div>Không có dữ liệu chỉnh sửa</div>;
    
    // Local state for the form. Changes here are applied to the global state (and API) on Save.
    const [formState, setFormState] = useState({...editingItem});
    
    // Cập nhật formState khi editingItem thay đổi (nếu người dùng thêm một item mới và vào view này)
    useEffect(() => {
      setFormState(editingItem);
    }, [editingItem]);

    const handleSave = async () => {
      // Cập nhật tất cả các trường từ formState lên API
      try {
        const response = await fetch(`/api/items/${formState.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(formState),
        });
      
        if (!response.ok) {
          throw new Error('Failed to save item detail via API');
        }

        // Nếu thành công, cập nhật global state
        setItems(prev => prev.map(i => i.id === formState.id ? formState : i));
        
        navigateTo('dashboard');
      
      } catch (error) {
        console.error("Lỗi khi lưu chi tiết khoản chi:", error);
        alert("Không thể lưu thay đổi. Vui lòng kiểm tra Server.");
      }
    };

    return (
      <div className="max-w-lg mx-auto animate-fade-in">
        <button onClick={() => navigateTo('dashboard')} className="flex items-center text-slate-500 hover:text-emerald-600 mb-4">
          <ArrowLeft size={16} className="mr-1" /> Quay lại
        </button>
        
        <Card className="p-0 overflow-hidden">
          <div className="bg-emerald-600 text-white p-4 font-bold text-lg flex items-center gap-2">
            <Calculator size={24} /> Chỉnh Sửa Chi Tiết
          </div>
          <div className="p-6 space-y-4">
            <Input 
              label="Mô tả khoản chi"
              value={formState.description}
              onChange={(e) => setFormState({...formState, description: e.target.value})}
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Phân loại</label>
                <select 
                  className="w-full border border-slate-300 rounded px-3 py-2 text-slate-700"
                  value={formState.category}
                  onChange={(e) => setFormState({...formState, category: e.target.value})}
                >
                  {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase mb-1 block">Đơn vị</label>
                  <select 
                  className="w-full border border-slate-300 rounded px-3 py-2 text-slate-700"
                  value={formState.unit}
                  onChange={(e) => setFormState({...formState, unit: e.target.value})}
                >
                  {units.map(u => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>

            <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100 mt-4">
              <h3 className="text-emerald-800 font-bold text-sm mb-3 uppercase">Điều chỉnh Số Lượng & Giá</h3>
              <div className="grid grid-cols-2 gap-6">
                <div className="flex flex-col">
                  <label className="text-sm font-medium text-slate-700 mb-1">Số lượng</label>
                  <div className="flex items-center">
                    <button 
                      onClick={() => setFormState({...formState, quantity: Math.max(0, formState.quantity - 1)})}
                      className="w-8 h-10 bg-white border rounded-l hover:bg-slate-100 text-slate-600"
                    >-</button>
                    <input 
                      type="number" 
                      className="flex-1 h-10 text-center border-y focus:outline-none"
                      value={formState.quantity}
                      onChange={(e) => setFormState({...formState, quantity: Number(e.target.value)})}
                    />
                      <button 
                      onClick={() => setFormState({...formState, quantity: formState.quantity + 1})}
                      className="w-8 h-10 bg-white border rounded-r hover:bg-slate-100 text-slate-600"
                    >+</button>
                  </div>
                </div>

                <div className="flex flex-col">
                  <label className="text-sm font-medium text-slate-700 mb-1">Đơn giá (VND)</label>
                  <input 
                    type="number"
                    className="h-10 border rounded px-3 focus:ring-2 ring-emerald-500 outline-none"
                    value={formState.price}
                    onChange={(e) => setFormState({...formState, price: Number(e.target.value)})}
                  />
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-emerald-200 flex justify-between items-center">
                  <span className="text-sm text-emerald-700 font-medium">Tổng thành tiền:</span>
                  <span className="text-xl font-bold text-emerald-700">{formatCurrency(formState.quantity * formState.price)}</span>
              </div>
            </div>

            <button 
              onClick={handleSave}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-lg flex justify-center items-center gap-2 mt-4 transition-colors"
            >
              <Save size={20} /> Lưu thay đổi
            </button>
          </div>
        </Card>
      </div>
    );
  };

  // --- RETURN CHÍNH CỦA APP ---
  return (
    <div className="flex h-screen bg-slate-100 font-sans text-slate-800 overflow-hidden">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Mobile Header */}
        <div className="md:hidden bg-white p-4 shadow-sm flex items-center gap-3">
          <button onClick={() => setIsMobileMenuOpen(true)} className="text-slate-600">
            <Menu size={24} />
          </button>
          <span className="font-bold text-emerald-700">Quản Lý Chi Tiêu</span>
        </div>

        {/* Scrollable Content */}
        <main className="flex-1 overflow-auto p-4 md:p-8">
          {isLoading ? ( // HIỂN THỊ LOADING KHI ĐANG TẢI (Commit 3)
            <div className="text-center p-20 text-xl font-semibold text-emerald-600">
              Đang tải dữ liệu từ Server Backend...
            </div>
          ) : (
            <>
              {currentView === 'dashboard' && <DashboardView />}
              {currentView === 'categories' && <CategoriesView />}
              {currentView === 'units' && <UnitsView />}
              {currentView === 'edit-item' && <ItemEditView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}