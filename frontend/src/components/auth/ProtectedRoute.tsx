import { useAuthStore } from "@/stores/useAuthStore";
import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router";

const ProtectedRoute = () => {
    const {accessToken, loading, refresh, fetchMe} = useAuthStore();
    const [starting, setStarting] = useState(true);

    const init = async () => {
        const current = useAuthStore.getState();
        if(!current.accessToken){
            await refresh();
        } else {
            await fetchMe();
        }

        setStarting(false);
    }

    useEffect(() => {
        init();
    }, []);

    if(starting || loading) {
        return (
            <div className="flex h-screen items-center justify-center">Đang tải trang...</div>
        );
    }

    if(!accessToken) {
        return (
            <Navigate to="/signin" replace/>
        )
    }

    return (
        <Outlet></Outlet>
    )
}

export default ProtectedRoute
