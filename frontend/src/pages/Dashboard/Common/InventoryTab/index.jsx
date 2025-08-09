import { useContext, useState } from 'react';
import { FaCartArrowDown, FaPills, FaStackOverflow } from 'react-icons/fa';
import { useNavigate } from 'react-router-dom';

import AddInventory from '../../../../components/Dashboard/Components/InventoryManagement/AddInventory';
import InventoryTable from '../../../../components/Dashboard/Components/InventoryManagement/InventoryTable';
import TabHeader from '../../../../components/Dashboard/Components/TabHeader';
import { Button } from '../../../../components/UI/Button';
import { authContext } from '../../../../context/AuthContext';

const InventoryTab = () => {
  const { role } = useContext(authContext);
  const [refresh, setRefresh] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="bg-white rounded-xl shadow-lg overflow-hidden space-y-4">
      <TabHeader
        title="Inventory Management"
        subtitle="Manage Inventory (Medicines, Lab Equipment, Utility)."
        icon={<FaPills />}
      />

      <div className="w-full p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        {role === 'admin' || role === 'pharmacist' ? (
          <AddInventory
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            refresh={() => setRefresh(!refresh)}
            onItemAdded={() => setRefresh(!refresh)}
          />
        ) : null}
        {role === 'admin' && (
          <>
            <Button
              title="Low Stock Alerts"
              variant="primary"
              onClick={() => navigate('/admin/dashboard/inventory/low-stock')}
              icon={<FaCartArrowDown />}
            />
            <Button
              title="Inventory Analytics"
              variant="primary"
              onClick={() => navigate('/admin/dashboard/inventory/stats')}
              icon={<FaStackOverflow />}
            />
          </>
        )}
      </div>

      <InventoryTable refresh={refresh} />
    </div>
  );
};

export default InventoryTab;
