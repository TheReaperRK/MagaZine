import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';

import { migrar } from '@/db/migraciones';

const NOMBRE_BD = 'magazine.db';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={NOMBRE_BD} onInit={migrar}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerBackTitle: 'Atrás' }}>
        <Stack.Screen name="index" options={{ title: 'MagaZine' }} />
        <Stack.Screen name="placas/index" options={{ title: 'Placas' }} />
        <Stack.Screen name="placas/nueva" options={{ title: 'Nueva placa', presentation: 'modal' }} />
        <Stack.Screen name="placas/[id]" options={{ title: 'Placa' }} />
        <Stack.Screen name="placas/editar" options={{ title: 'Editar placa', presentation: 'modal' }} />
        <Stack.Screen name="pedidos/index" options={{ title: 'Pedidos' }} />
        <Stack.Screen name="pedidos/nuevo" options={{ title: 'Nuevo pedido', presentation: 'modal' }} />
        <Stack.Screen name="pedidos/[id]" options={{ title: 'Pedido' }} />
        <Stack.Screen name="pedidos/editar" options={{ title: 'Editar pedido', presentation: 'modal' }} />
        <Stack.Screen name="pedidos/planificar" options={{ title: 'Planificar por calendario' }} />
        <Stack.Screen name="pedidos/conjunto" options={{ title: 'Planificar varios pedidos' }} />
        <Stack.Screen name="ajustes" options={{ title: 'Ajustes' }} />
        <Stack.Screen name="copia" options={{ title: 'Copia de seguridad' }} />
      </Stack>
    </SQLiteProvider>
  );
}
