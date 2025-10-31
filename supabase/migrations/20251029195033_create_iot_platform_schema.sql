/*
  # IoT Platform Database Schema

  ## Overview
  Complete database schema for Zyntra IoT platform including user profiles, devices, sensor data, and chat history.

  ## New Tables
  
  ### 1. `profiles`
  - `id` (uuid, primary key, references auth.users)
  - `email` (text, unique)
  - `full_name` (text)
  - `avatar_url` (text, nullable)
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  
  ### 2. `devices`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references profiles)
  - `name` (text)
  - `type` (text) - sensor type (temperature, humidity, motion, etc.)
  - `status` (text) - online/offline/error
  - `description` (text, nullable)
  - `location` (text, nullable)
  - `created_at` (timestamptz)
  - `last_active` (timestamptz)
  
  ### 3. `sensor_data`
  - `id` (uuid, primary key)
  - `device_id` (uuid, references devices)
  - `value` (numeric)
  - `unit` (text) - °C, %, etc.
  - `timestamp` (timestamptz)
  - Indexed on device_id and timestamp for fast queries
  
  ### 4. `chat_history`
  - `id` (uuid, primary key)
  - `user_id` (uuid, references profiles)
  - `message` (text)
  - `response` (text)
  - `created_at` (timestamptz)

  ## Security (RLS Policies)
  - All tables have RLS enabled
  - Users can only access their own data
  - Profiles: users can read/update their own profile
  - Devices: users can CRUD their own devices
  - Sensor data: users can read data for their devices, insert new readings
  - Chat history: users can read/insert their own chat messages

  ## Important Notes
  1. All timestamps use `timestamptz` for proper timezone handling
  2. Foreign key constraints ensure data integrity
  3. Indexes on frequently queried columns for performance
  4. RLS policies enforce strict data isolation between users
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  full_name text,
  avatar_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Create devices table
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'sensor',
  status text NOT NULL DEFAULT 'offline',
  description text,
  location text,
  created_at timestamptz DEFAULT now(),
  last_active timestamptz DEFAULT now()
);

ALTER TABLE devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own devices"
  ON devices FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own devices"
  ON devices FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own devices"
  ON devices FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own devices"
  ON devices FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create sensor_data table
CREATE TABLE IF NOT EXISTS sensor_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  value numeric NOT NULL,
  unit text NOT NULL,
  timestamp timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sensor_data_device_timestamp 
  ON sensor_data(device_id, timestamp DESC);

ALTER TABLE sensor_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view sensor data for own devices"
  ON sensor_data FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM devices
      WHERE devices.id = sensor_data.device_id
      AND devices.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert sensor data for own devices"
  ON sensor_data FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM devices
      WHERE devices.id = sensor_data.device_id
      AND devices.user_id = auth.uid()
    )
  );

-- Create chat_history table
CREATE TABLE IF NOT EXISTS chat_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  message text NOT NULL,
  response text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_history_user_created 
  ON chat_history(user_id, created_at DESC);

ALTER TABLE chat_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own chat history"
  ON chat_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own chat messages"
  ON chat_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);