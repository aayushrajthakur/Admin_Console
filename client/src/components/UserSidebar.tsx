import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { RefreshCw, Search, Users, List, MapPin } from 'lucide-react';
import { UserLocation } from '@shared/schema';
import DeleteUserButton from './DeleteUserButton';

interface UserSidebarProps {
  users: UserLocation[];
  isLoading: boolean;
  onRefresh: () => void;
  onUserClick: (user: UserLocation) => void;
}

export default function UserSidebar({ users, isLoading, onRefresh, onUserClick }: UserSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showOnlineOnly, setShowOnlineOnly] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const matchesSearch = user.username.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesOnlineFilter = !showOnlineOnly || user.isOnline;
      return matchesSearch && matchesOnlineFilter;
    });
  }, [users, searchQuery, showOnlineOnly]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  const formatTimestamp = (timestamp: number) => {
    const now = Date.now();
    const diff = now - timestamp;
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
  };

  const getUserInitial = (username: string) => username.charAt(0).toUpperCase();

  const getAvatarColor = (username: string) => {
    const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500', 'bg-pink-500', 'bg-indigo-500'];
    const index = username.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const onlineUsers = users.filter(user => user.isOnline).length;
  const recentUsers = users.filter(user => Date.now() - user.timestamp < 3600000).length; // Last hour

  return (
    <div className="w-80 bg-white shadow-lg border-r border-gray-200 flex flex-col">
      {/* Controls Panel */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">User Locations</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="p-2 text-primary hover:bg-blue-50"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
            <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          </div>
          
          <div className="flex space-x-2">
            <Button
              variant={showOnlineOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setShowOnlineOnly(!showOnlineOnly)}
              className="flex-1"
            >
              <Users className="h-4 w-4 mr-1" />
              Online Only
            </Button>
            
            <Button variant="outline" size="sm" className="px-3">
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* User List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="p-8 text-center">
            <RefreshCw className="h-8 w-8 animate-spin text-gray-400 mx-auto mb-2" />
            <p className="text-gray-500">Loading user locations...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center">
            <MapPin className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No users found</h3>
            <p className="text-gray-500">
              {users.length === 0 
                ? "Users will appear here once they start sharing their location."
                : "Try adjusting your search or filter criteria."}
            </p>
          </div>
        ) : (
          filteredUsers.map((user) => (
            <div
              key={user.username}
              className="p-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
              onClick={() => onUserClick(user)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div className={`w-10 h-10 ${getAvatarColor(user.username)} text-white rounded-full flex items-center justify-center font-medium`}>
                      {getUserInitial(user.username)}
                    </div>
                    <div 
                      className={`absolute -bottom-1 -right-1 w-4 h-4 border-2 border-white rounded-full ${
                        user.isOnline ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
                      }`}
                    />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-medium text-gray-900">{user.username}</h3>
                    <p className="text-sm text-gray-500">{formatTimestamp(user.timestamp)}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="text-right">
                    <div className="text-xs text-gray-400">
                      {user.latitude.toFixed(4)}, {user.longitude.toFixed(4)}
                    </div>
                    {user.accuracy && (
                      <div className="text-xs text-gray-500 mt-1">
                        ±{user.accuracy}m accuracy
                      </div>
                    )}
                  </div>
                  <DeleteUserButton user={user} onUserDeleted={onRefresh} />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Statistics Panel */}
      <div className="p-4 bg-gray-50 border-t border-gray-200">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-primary">{users.length}</div>
            <div className="text-xs text-gray-500">Total Users</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-green-500">{onlineUsers}</div>
            <div className="text-xs text-gray-500">Online</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-orange-500">{recentUsers}</div>
            <div className="text-xs text-gray-500">Recent</div>
          </div>
        </div>
      </div>
    </div>
  );
}
