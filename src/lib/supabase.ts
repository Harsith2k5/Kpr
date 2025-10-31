import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type Device = {
  id: string;
  user_id: string;
  name: string;
  type: string;
  status: 'online' | 'offline' | 'error';
  description: string | null;
  location: string | null;
  created_at: string;
  last_active: string;
};

export type SensorData = {
  id: string;
  device_id: string;
  value: number;
  unit: string;
  timestamp: string;
};

export type ChatMessage = {
  id: string;
  user_id: string;
  message: string;
  response: string;
  created_at: string;
};
