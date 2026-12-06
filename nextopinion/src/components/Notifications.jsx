import React, { useEffect, useState } from "react";
import API from "../api";

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);

  const load = () =>
    API.get("/notifications")
      .then((r) => setItems(r.data.notifications || []))
      .catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  const unread = items.filter((n) => !n.is_read).length;

  const toggle = async () => {
    setOpen(!open);
    if (!open && unread) {
      await API.post("/notifications/read").catch(() => {});
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    }
  };

  return (
    <div className="relative">
      <button onClick={toggle} className="relative px-3 py-2 rounded-full bg-gray-800 border border-gray-700 hover:bg-gray-700" aria-label="Notifications">
        🔔
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs rounded-full px-1.5">{unread}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto bg-gray-800 border border-gray-700 rounded-xl shadow-2xl z-40 text-left">
          {items.length === 0 ? (
            <p className="p-4 text-sm text-gray-400">No notifications yet.</p>
          ) : (
            items.map((n) => (
              <div key={n.id} className="p-3 border-b border-gray-700 text-sm">
                <p className="text-gray-200">{n.message}</p>
                <p className="text-xs text-gray-500 mt-1">{n.created_at ? new Date(n.created_at + "Z").toLocaleString() : ""}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
