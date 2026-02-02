import { useEffect } from "react";
import { Alert } from "react-native";

type SensorDataEntry = {
  timestamp: number;
  value: number;
};

type SensorData = {
  [key: string]: {
    data: SensorDataEntry[];
  };
};

type MoistureAlertState = {
  dry: boolean;
  wet: boolean;
};

type AlertTriggeredState = {
  [key: string]: boolean | MoistureAlertState | undefined;
};

type Props = {
  sensorData: SensorData;
  gasUnit: "ppm" | "%";
  temperatureUnit: "Celsius" | "Fahrenheit";
  controlMod: boolean;
  alertTriggered: AlertTriggeredState;
  setAlertTriggered: React.Dispatch<React.SetStateAction<AlertTriggeredState>>;
};

export const useSensorAlerts = ({
  sensorData,
  gasUnit,
  temperatureUnit,
  alertTriggered,
  setAlertTriggered,
}: Props) => {
  // GAS ALERT
  useEffect(() => {
    const thresholds = { moderate: 800, hazardous: 1000 };
    const gasData = sensorData["gas"]?.data;
    if (!gasData?.length) return;

    const latestValue = gasData[gasData.length - 1].value;
    const ppm = gasUnit === "%" ? (latestValue / 100) * 10000 : latestValue;

    if (ppm > thresholds.moderate) {
      if (!alertTriggered["gas"]) {
        const message =
          ppm > thresholds.hazardous
            ? `☠️ GAS ALERT: Hazardous level detected! (${ppm.toFixed(2)} ppm)`
            : `⚠️ GAS ALERT: Moderate level detected! (${ppm.toFixed(2)} ppm)`;
        Alert.alert("⚠️ Gas Sensor Alert", message);
        setAlertTriggered((prev) => ({ ...prev, gas: true }));
      }
    } else {
      if (alertTriggered["gas"]) {
        setAlertTriggered((prev) => ({ ...prev, gas: false }));
      }
    }
  }, [sensorData, gasUnit]);

  // TEMPERATURE ALERT
  useEffect(() => {
    const thresholds = { low: 15, high: 25 };
    let message = "";

    const processTemp = (key: string, label: string) => {
      const data = sensorData[key]?.data;
      if (!data?.length) return;
      const val = data[data.length - 1].value;
      const triggered = alertTriggered[key] as boolean;

      if (val < thresholds.low && !triggered) {
        message += `⚠️ ${label} too cold! (${val.toFixed(2)}°${temperatureUnit === "Fahrenheit" ? "F" : "C"})\n`;
        setAlertTriggered((prev) => ({ ...prev, [key]: true }));
      } else if (val > thresholds.high && !triggered) {
        message += `⚠️ ${label} too hot! (${val.toFixed(2)}°${temperatureUnit === "Fahrenheit" ? "F" : "C"})\n`;
        setAlertTriggered((prev) => ({ ...prev, [key]: true }));
      } else if (val >= thresholds.low && val <= thresholds.high && triggered) {
        setAlertTriggered((prev) => ({ ...prev, [key]: false }));
      }
    };

    processTemp("temperature1", "Zone 1 & 2");
    processTemp("temperature2", "Zone 3 & 4");

    if (message) Alert.alert("⚠️ Temperature Alert", message.trim());
  }, [sensorData, temperatureUnit]);

  // MOISTURE ALERT
  useEffect(() => {
    const thresholds = { low: 75, high: 85 };
    let message = "";

    const checkMoisture = (key: string, zone: string) => {
      const data = sensorData[key]?.data;
      if (!data?.length) return;
      const val = data[data.length - 1].value;
      const alertState = alertTriggered[key] as MoistureAlertState | undefined;

      if (val < thresholds.low && !alertState?.dry) {
        message += `⚠️ ${zone} is too dry! (${val.toFixed(2)}%)\n`;
        setAlertTriggered((prev) => ({
          ...prev,
          [key]: { ...(prev[key] as MoistureAlertState), dry: true, wet: false },
        }));
      } else if (val > thresholds.high && !alertState?.wet) {
        message += `⚠️ ${zone} is too wet! (${val.toFixed(2)}%)\n`;
        setAlertTriggered((prev) => ({
          ...prev,
          [key]: { ...(prev[key] as MoistureAlertState), wet: true, dry: false },
        }));
      } else if (val >= thresholds.low && val <= thresholds.high) {
        setAlertTriggered((prev) => ({
          ...prev,
          [key]: { dry: false, wet: false },
        }));
      }
    };

    checkMoisture("moisture1", "Zone 1");
    checkMoisture("moisture2", "Zone 2");
    checkMoisture("moisture3", "Zone 3");
    checkMoisture("moisture4", "Zone 4");

    if (message) Alert.alert("⚠️ Moisture Alert", message.trim());
  }, [sensorData]);
};
