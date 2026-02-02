import { useEffect, useState } from "react";
import { Timestamp, doc, collection, query, orderBy, where, limit, onSnapshot } from "firebase/firestore";
import { db } from "@/firebaseConfig";

// Define allowed sensor keys
type SensorKey = 
  | "temperature1" 
  | "temperature2" 
  | "gas" 
  | "moisture1" 
  | "moisture2" 
  | "moisture3" 
  | "moisture4";

// Define a type for sensor data object
type SensorData = {
  [key in SensorKey]: number | null;
};

export const useHistoricalSensorData = (
  selectedDate: string, 
  temperatureUnit: string, 
  gasUnit: string
): SensorData => {
  const [sensorData, setSensorData] = useState<SensorData>({
    temperature1: null,
    temperature2: null,
    gas: null,
    moisture1: null,
    moisture2: null,
    moisture3: null,
    moisture4: null,
  });

  useEffect(() => {
    if (!selectedDate) return;

    // Convert selectedDate string to a Date object
    const startOfDay = new Date(selectedDate);
    startOfDay.setHours(0, 0, 0, 0);  // Set time to the beginning of the day
    const endOfDay = new Date(startOfDay);
    endOfDay.setHours(23, 59, 59, 999);  // Set time to the end of the day

    // Define the sensors to fetch data for
    const sensors: SensorKey[] = [
      "temperature1",
      "temperature2",
      "gas",
      "moisture1",
      "moisture2",
      "moisture3",
      "moisture4",
    ];

    // Set up Firestore listeners for each sensor
    const unsubscribers = sensors.map((sensor) => {
      const sensorDocRef = doc(db, "sensorData", sensor);
      const historicalCollectionRef = collection(sensorDocRef, "historicalData");

      const q = query(
        historicalCollectionRef,
        orderBy("timestamp", "desc"),
        where("timestamp", ">=", Timestamp.fromDate(startOfDay)),  // Use Timestamp for comparison
        where("timestamp", "<=", Timestamp.fromDate(endOfDay)),  // Use Timestamp for comparison
        limit(1)
      );

      // Subscribe to the query and update the sensor data state
      return onSnapshot(q, (querySnapshot) => {
        if (!querySnapshot.empty) {
          const latestEntry = querySnapshot.docs[0].data();
          let value = latestEntry.value || 0;

          // Convert temperature to Fahrenheit if needed
          if ((sensor === "temperature1" || sensor === "temperature2") && temperatureUnit === "Fahrenheit") {
            value = (value * 9) / 5 + 32;
          }

          // Convert gas level to percentage if needed
          if (sensor === "gas" && gasUnit === "Percentage") {
            value = value / 10000;
          }

          // Update state with the latest sensor value
          setSensorData((prev) => ({
            ...prev,
            [sensor]: parseFloat(value.toFixed(2)),
          }));
        } else {
          // If no data for that date, set sensor value to null
          setSensorData((prev) => ({
            ...prev,
            [sensor]: null,
          }));
        }
      });
    });

    // Clean up the listeners when the component unmounts or selectedDate changes
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [selectedDate, temperatureUnit, gasUnit]);

  return sensorData;
};
