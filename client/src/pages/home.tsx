import { useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, AlertCircle, Wifi, WifiOff } from 'lucide-react';
import { database, ref, onValue, off } from '@/lib/firebase';
import { UserLocation, userLocationSchema } from '@shared/schema';
import LocationMap from '@/components/LocationMap';
import UserSidebar from '@/components/UserSidebar';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import AndroidDebugHelper from '@/components/AndroidDebugHelper';

export default function Home() {
  const [users, setUsers] = useState<UserLocation[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserLocation | null>(null);
  const [realTimeEnabled, setRealTimeEnabled] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting');
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const { toast } = useToast();

  const fetchUserLocations = useCallback(() => {
    setIsLoading(true);
    setError(null);
    
    try {
      const locationsRef = ref(database, 'users');
      console.log('Firebase config:', {
        databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY ? '***provided***' : 'missing'
      });
      
      const unsubscribe = onValue(locationsRef, (snapshot) => {
        try {
          setConnectionStatus('connected');
          const data = snapshot.val();
          console.log('Firebase data received:', data);
          
          if (!data) {
            console.log('No data found at /users path');
            setUsers([]);
            setIsLoading(false);
            return;
          }

          console.log('Number of users found:', Object.keys(data).length);

          const userLocations: UserLocation[] = [];
          
          Object.entries(data).forEach(([userId, userData]) => {
            try {
              const userDataObj = userData as any;
              let locationData = userDataObj?.location;
              
              // Handle direct location format (test data)
              if (locationData && locationData.latitude && locationData.longitude) {
                const timestamp = locationData.timestamp || Date.now();
                const parsed = userLocationSchema.parse({
                  username: locationData.username || userId,
                  latitude: locationData.latitude,
                  longitude: locationData.longitude,
                  timestamp: timestamp,
                  accuracy: locationData.accuracy,
                  isOnline: Date.now() - timestamp < 300000, // 5 minutes
                });
                userLocations.push(parsed);
                return;
              }
              
              // Handle nested location format from Android (users/{userId}/location/{key})
              if (locationData && typeof locationData === 'object') {
                const locationEntries = Object.entries(locationData);
                if (locationEntries.length > 0) {
                  // Get the latest entry (last one)
                  const [, latestLocation] = locationEntries[locationEntries.length - 1];
                  const latestData = latestLocation as any;
                  
                  if (latestData?.latitude && latestData?.longitude) {
                    const timestamp = latestData.timestamp || Date.now();
                    const parsed = userLocationSchema.parse({
                      username: latestData.username || userId,
                      latitude: latestData.latitude,
                      longitude: latestData.longitude,
                      timestamp: timestamp,
                      accuracy: latestData.accuracy,
                      isOnline: Date.now() - timestamp < 300000, // 5 minutes
                    });
                    userLocations.push(parsed);
                    return;
                  }
                }
              }
              
              console.warn(`No valid location data found for user ${userId}`, userDataObj);
            } catch (parseError) {
              console.warn(`Invalid data for user ${userId}:`, parseError, userData);
            }
          });

          setUsers(userLocations);
          setLastUpdated(new Date());
          setIsLoading(false);
          
          if (userLocations.length > 0) {
            toast({
              title: "Locations Updated",
              description: `Found ${userLocations.length} user location${userLocations.length === 1 ? '' : 's'}`,
            });
          }
        } catch (err) {
          console.error('Error processing location data:', err);
          setError('Failed to process location data');
          setConnectionStatus('disconnected');
          setIsLoading(false);
        }
      }, (error) => {
        console.error('Firebase error:', error);
        setError(`Firebase connection error: ${error.message}`);
        setConnectionStatus('disconnected');
        setIsLoading(false);
        toast({
          title: "Connection Error",
          description: "Failed to connect to Firebase. Please check your configuration.",
          variant: "destructive",
        });
      });

      return unsubscribe;
    } catch (err: any) {
      console.error('Setup error:', err);
      setError(`Setup error: ${err.message}`);
      setConnectionStatus('disconnected');
      setIsLoading(false);
      return () => {};
    }
  }, [toast]);

  useEffect(() => {
    if (realTimeEnabled) {
      const unsubscribe = fetchUserLocations();
      return () => {
        if (typeof unsubscribe === 'function') {
          unsubscribe();
        }
      };
    }
  }, [realTimeEnabled, fetchUserLocations]);

  const handleRefresh = async () => {
    if (realTimeEnabled) {
      // Already listening to real-time updates
      toast({
        title: "Real-time Active",
        description: "Locations are automatically updating in real-time",
      });
    } else {
      fetchUserLocations();
    }
  };

  const handleUserClick = (user: UserLocation) => {
    setSelectedUser(user);
  };

  const handleToggleRealTime = () => {
    setRealTimeEnabled(!realTimeEnabled);
    if (!realTimeEnabled) {
      toast({
        title: "Real-time Enabled",
        description: "Location updates will now be received automatically",
      });
    } else {
      toast({
        title: "Real-time Disabled",
        description: "You can manually refresh to get latest locations",
      });
    }
  };

  const formatLastUpdated = () => {
    const now = new Date();
    const diff = now.getTime() - lastUpdated.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'Just now';
    if (minutes === 1) return '1 min ago';
    return `${minutes} min ago`;
  };

  if (error && users.length === 0) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
        <div className="space-y-4">
          <Card className="w-full max-w-md mx-4">
            <CardContent className="pt-6">
              <div className="flex mb-4 gap-2">
                <AlertCircle className="h-8 w-8 text-red-500" />
                <h1 className="text-2xl font-bold text-gray-900">Connection Error</h1>
              </div>
              <p className="mt-4 text-sm text-gray-600 mb-4">{error}</p>
              <Button onClick={() => window.location.reload()} className="w-full">
                Retry Connection
              </Button>
            </CardContent>
          </Card>
          <AndroidDebugHelper />
        </div>
      </div>
    );
  }



  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0 flex items-center">
                <MapPin className="h-6 w-6 text-primary mr-3" />
                <span className="text-xl font-bold text-gray-900">Location Tracker</span>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                {connectionStatus === 'connected' ? (
                  <Wifi className="h-4 w-4 text-green-500" />
                ) : (
                  <WifiOff className="h-4 w-4 text-red-500" />
                )}
                <span className="text-sm text-gray-600 capitalize">{connectionStatus}</span>
              </div>
              <span className="text-sm text-gray-500">
                Last updated: {formatLastUpdated()}
              </span>
              <span className="text-sm text-blue-600">
                Ready for Android data
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        <UserSidebar
          users={users}
          isLoading={isLoading}
          onRefresh={handleRefresh}
          onUserClick={handleUserClick}
        />
        
        <LocationMap
          users={users}
          selectedUser={selectedUser}
          onUserClick={handleUserClick}
          realTimeEnabled={realTimeEnabled}
          onToggleRealTime={handleToggleRealTime}
        />
      </div>
    </div>
  );
}
