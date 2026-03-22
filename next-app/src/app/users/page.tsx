"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import Navbar from "@/components/Navbar/Navbar";
import RequestPopup from "@/components/RequestPopup/RequestPopup";
import styles from "./users.module.scss";

interface UserItem {
  id: string;
  name: string;
  email: string;
}

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [users, setUsers] = useState<UserItem[]>([]);
  const debouncedSearch = useDebounce(search, 300);

  const [popupOpen, setPopupOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);

  useEffect(() => {
    async function fetchUsers() {
      try {
        const { data } = await api.get("/api/users", {
          params: { search: debouncedSearch },
        });
        setUsers(data);
      } catch {
        // handled by interceptor
      }
    }
    fetchUsers();
  }, [debouncedSearch]);

  function openPopup(user: UserItem) {
    setSelectedUser(user);
    setPopupOpen(true);
  }

  return (
    <div className={styles.page}>
      <Navbar />
      <div className={styles.content}>
        <div className={styles.searchBar}>
          <input
            className="input"
            type="text"
            placeholder="Search users by name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {users.length === 0 ? (
          <div className={styles.empty}>No users found</div>
        ) : (
          <div className={styles.grid}>
            {users.map((u) => (
              <div key={u.id} className={`card ${styles.userCard}`}>
                <div className={styles.userInfo}>
                  <span className={styles.name}>{u.name}</span>
                  <span className={styles.email}>{u.email}</span>
                </div>
                <button
                  className={`btn btn-primary ${styles.sendBtn}`}
                  onClick={() => openPopup(u)}
                >
                  Send Money
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Activity pattern: always mounted, visibility toggled */}
      <RequestPopup
        isOpen={popupOpen}
        onClose={() => setPopupOpen(false)}
        receiverId={selectedUser?.id ?? ""}
        receiverName={selectedUser?.name ?? ""}
      />
    </div>
  );
}
