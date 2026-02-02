import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, ScrollView, ImageBackground, TouchableOpacity, Alert } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import { db } from "@/firebaseConfig";
import { doc, query, orderBy, limit, onSnapshot, collection, updateDoc, serverTimestamp, addDoc } from "firebase/firestore"; // update imports
import { useSettings } from "@/SettingsContext";
import { useRouter } from "expo-router";

const Stat = () => {
  const router = useRouter();
  const { isDarkMode, temperatureUnit } = useSettings();

  const [sensorData, setSensorData] = useState({
    temperature1: { data: [] },
    temperature2: { data: [] },
  });

  const [controlMod, setControlModules] = useState({
    Tpeltier1: { status: false },
    Tpeltier2: { status: false },

  })

  const [alertTriggered, setAlertTriggered] = useState({
    temperature1: false,
    temperature2: false,
  });

  useEffect(() => {
    const fetchData = (sensor) => {
      const historicalRef = collection(db, "sensorData", sensor, "historicalData");

      const q = query(historicalRef, orderBy("timestamp", "desc"), limit(20));
      
      return onSnapshot(q, (snapshot) => {
        const newData = snapshot.docs.map((docSnap, index) => {
          const { value = 0, timestamp } = docSnap.data();
          return {
            value,
            index,
            timestamp: timestamp?.toDate() || new Date()
          };
        });

        const orderedData = newData.reverse();
  
        setSensorData((prev) => ({
          ...prev,
          [sensor]: {
            data: orderedData,
          },
        }));
      }, (error) => {
        console.error("Firestore historicalData error:", error);
      });
    };
  
    const fetchControlModule = (module) => {
      const docRef = doc(db, "controlMod", module);
      return onSnapshot(docRef, (documentSnapshot) => {
        if (documentSnapshot.exists()) {
          setControlModules((prev) => ({
            ...prev,
            [module]: { status: documentSnapshot.data().status },
          }));
        }
      }, (error) => {
        console.error("Firestore control error: ", error);
      });
    };
  
    const sensorUnsubscribes = ["temperature1", "temperature2"].map(fetchData);
    const controlUnsubscribes = ["Tpeltier1", "Tpeltier2"].map(fetchControlModule);
  
    return () => {
      sensorUnsubscribes.forEach((unsubscribe) => unsubscribe());
      controlUnsubscribes.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  useEffect(() => {
    const thresholds = { low: 15, high: 25 };
    let alertMessage = "";
  
    const checkTemperature = (sensorKey, zoneName) => {
      const latestData = sensorData[sensorKey]?.data;
      if (!latestData || latestData.length === 0) return;
    
      const latestValue = latestData[latestData.length - 1].value;
    
      if (latestValue < thresholds.low && !alertTriggered[sensorKey]) {
        alertMessage += `⚠️ ${zoneName} too cold! (${latestValue.toFixed(2)}°${temperatureUnit === "Fahrenheit" ? "F" : "C"})\n`;
        setAlertTriggered((prev) => ({ ...prev, [sensorKey]: true })); // Set alert triggered flag
      } else if (latestValue > thresholds.high && !alertTriggered[sensorKey]) {
        alertMessage += `⚠️ ${zoneName} too hot! (${latestValue.toFixed(2)}°${temperatureUnit === "Fahrenheit" ? "F" : "C"})\n`;
        setAlertTriggered((prev) => ({ ...prev, [sensorKey]: true })); // Set alert triggered flag
      }
    };
    
  
    checkTemperature("temperature1", "Zone 1 & 2");
    checkTemperature("temperature2", "Zone 3 & 4");
  
    if (alertMessage) {
      Alert.alert("⚠️ Temperature Alert", alertMessage.trim());
    }
  }, [sensorData, temperatureUnit, controlMod, alertTriggered]);
  
  useEffect(() => {
    // Reset alert triggers when temperatures are back in range
    const resetAlerts = () => {
      const thresholds = { low: 15, high: 25 };
      Object.entries(sensorData).forEach(([sensorKey, { data }]) => {
        const latestValue = data[data.length - 1]?.value;
        if (latestValue >= thresholds.low && latestValue <= thresholds.high) {
          setAlertTriggered((prev) => ({ ...prev, [sensorKey]: false }));
        }
      });
    };

    resetAlerts();
  }, [sensorData]);

  const toggleControl = async (module) => {
    const moduleRef = doc(db, "controlMod", module);
    const historyRef = collection(db, "controlMod", module, "history"); // Reference to subcollection
    const newStatus = !controlMod[module].status;
  
    try {
      // Update status in main document
      const updateData = {
        status: newStatus,
      };
  
      if (newStatus) {
        updateData.turnedOnTimestamp = serverTimestamp();
      }
  
      await updateDoc(moduleRef, updateData);
  
      // Add entry to history
      await addDoc(historyRef, {
        status: newStatus,
        timestamp: serverTimestamp(),
      });

      const otherModule = module === "Tpeltier1" ? "Tpeltier2" : "Tpeltier1";
      if (newStatus) {
        await updateDoc(doc(db, "controlMod", otherModule), { status: false});

        await addDoc(collection(db, "controlMod", otherModule, "history"), {
          status: false,
          timestamp: serverTimestamp()
        });
      };
  
      setControlModules((prev) => ({
        ...prev,
        [module]: {
          status: newStatus,
        },
      }));
    } catch (error) {
      console.error("Error updating control module status: ", error);
    }
  };

  const convertTemperature = (value) =>
    temperatureUnit === "Fahrenheit" ? ((value * 9) / 5 + 32).toFixed(2) : value.toFixed(2);

  const getLevelIndicator = (value) => {
    if (value <= 15) return "Low";
    if (value > 15 && value <=25) return "Normal";
    if (value > 25) return "High";
  };

  const dynamicStyles = getStyles(isDarkMode);

  return (
      <ImageBackground 
        source={require("@/assets/images/Background.png")}
        style={[dynamicStyles.background, isDarkMode ? dynamicStyles.darkBackground : null]}>

        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 60 }} style={dynamicStyles.container}>
          <View style={dynamicStyles.header}>
            <Text style={dynamicStyles.title}>Temperature Level</Text>
          </View>

          {/* Sensor Data Section */}
          {Object.entries(sensorData).map(([sensor, { data }], i) => (
            <View key={i} style={dynamicStyles.sectionContainer}>
              <Text style={dynamicStyles.zoneLabel}>
                {sensor === "temperature1" ? "Zone 1 & 2" : "Zone 3 & 4"}
              </Text>

              <ScrollView horizontal style={dynamicStyles.chartContainer}>
                <LineChart
                  data={data.map((d, idx) => ({ value: parseFloat(convertTemperature(d.value)), index: idx }))}
                  hideYAxisText={false}
                  thickness={3}
                  showGrid
                  color={sensor === "temperature1" ? "#E57373" : "#FF8A65"}
                  width={Math.max(400, data.length * 30 || 400)}
                  dataPointsColor={sensor === "temperature1" ? "#E57373" : "#FF8A65"}
                  isAnimated={false}
                  spacing={40}
                  hideDataPoints={false}
                  adjustToWidth={true}
                />
              </ScrollView>

              <View style={dynamicStyles.textContainer}>
                <Text style={dynamicStyles.label}>Current Reading:</Text>
                <Text style={dynamicStyles.value}>
                  {data.length > 0 ? convertTemperature(data[data.length - 1].value) : "N/A"} {temperatureUnit === "Fahrenheit" ? "°F" : "°C"}
                </Text>
              </View>

              <View style={dynamicStyles.textContainer}>
                <Text style={dynamicStyles.label}>Level Indicator:</Text>
                <Text style={dynamicStyles.level}>
                  {getLevelIndicator(data.length > 0 ? data[data.length - 1].value : 0)}
                </Text>
              </View>

              <Text style={dynamicStyles.label}>Historical Readings:</Text>
              <View style={dynamicStyles.historyContainer}>
                <ScrollView nestedScrollEnabled>
                  {data.map((d, index) => (
                    <Text key={index} style={dynamicStyles.historyText}>
                      {index + 1}. {convertTemperature(d.value)} {temperatureUnit === "Fahrenheit" ? "°F" : "°C"} - {d.timestamp.toLocaleString()}
                    </Text>
                  ))}
                </ScrollView>
              </View>
            </View>
          ))}

          <View style={dynamicStyles.sectionContainer}>
            <Text style={dynamicStyles.zoneLabel}>Peltier Control</Text>

            {[1, 2].map((i) => (
              <View key={i} style={dynamicStyles.controlCont}>
                <Text style={dynamicStyles.controlModule}>
                  {i === 1 ? "Peltier: Heating" : "Peltier: Cooling"}
                </Text>

                
                <TouchableOpacity
                  style={[
                    dynamicStyles.sensorButton,
                    controlMod[`Tpeltier${i}`]?.status ? dynamicStyles.buttonOn : dynamicStyles.buttonOff,
                  ]}
                  onPress={() => toggleControl(`Tpeltier${i}`)}
                >
                  <Text style={dynamicStyles.buttonText}>
                    {controlMod[`Tpeltier${i}`]?.status ? "Turn Off" : "Turn On"}
                  </Text>
                </TouchableOpacity>

                <View style={dynamicStyles.statusIndicator}>
                  <Text
                    style={[
                      dynamicStyles.statusText,
                      controlMod[`Tpeltier${i}`]?.status ? dynamicStyles.statusOn : dynamicStyles.statusOff,
                    ]}
                  >
                    {controlMod[`Tpeltier${i}`]?.status ? "Peltier is ON" : "Peltier is OFF"}
                  </Text>
                </View>
              </View>
            ))}
          </View>

        </ScrollView>

        <View style={dynamicStyles.footer}>
          <TouchableOpacity style={dynamicStyles.backButton} onPress={() => router.push("/")}>
            <Text style={dynamicStyles.buttonText}>Back to Home</Text>
          </TouchableOpacity>
        </View>

      </ImageBackground>

  );
};

export default Stat;

const getStyles = (isDarkMode) =>
  StyleSheet.create({
    container: { 
      flex: 1, 
      backgroundColor: "transparent" 
    },
    title: { 
      color: "#FFFFFF", 
      fontSize: 34, 
      fontWeight: "bold", 
      textAlign: "center" 
    },
    header: { 
      backgroundColor: isDarkMode ? "#333333" : "#5D4037", 
      borderBottomLeftRadius: 20, 
      borderBottomRightRadius: 20, 
      elevation: 8, 
      paddingVertical: 20 
    },
    sectionContainer: { 
      backgroundColor: isDarkMode ? "#2E2E2E" : "#FFF3E0", 
      borderRadius: 15, 
      padding: 20, 
      marginHorizontal: 20, 
      marginVertical: 12, 
      elevation: 5 
    },
    textContainer: { 
      flexDirection: "row", 
      justifyContent: "space-between", 
      marginVertical: 5 
    },
    label: { 
      fontSize: 16, 
      fontWeight: "bold", 
      color: isDarkMode ? "#BBBBBB" : "#5D4037" 
    },
    value: { 
      fontSize: 16, 
      color: isDarkMode ? "#FFFFFF" : "#3E2723" 
    },
    level: { 
      fontSize: 16, 
      fontWeight: "bold", 
      color: "#D84315" 
    },
    background: { 
      flex: 1, 
      width: "100%", 
      height: "100%", 
      resizeMode: "cover", 
      backgroundColor: '#F1F8E9' 
    },
    darkBackground: { 
      backgroundColor: '#1E1E1E' 
    },
    chartContainer: { 
      marginVertical: 10, 
      padding: 10, 
      borderRadius: 10, 
      backgroundColor: "#FFF", 
      shadowColor: "#000", 
      shadowOpacity: 0.1, 
      shadowRadius: 5, 
      elevation: 3 
    },
    sensorButton: { 
      paddingVertical: 12, 
      paddingHorizontal: 25, 
      borderRadius: 10, 
      alignItems: "center" 
    },
    buttonOn: { 
      backgroundColor: "#D84315" 
    },
    buttonOff: { 
      backgroundColor: "#4CAF50" 
    },    
    buttonText: {
      color: "#F5F5DC",
      fontSize: 16,
      fontWeight: "bold",
      textAlign: "center",
      marginTop: 5,
    },
    historyContainer: {
      maxHeight: 150,
      backgroundColor: isDarkMode ? "#424242" : "#FFCCBC",
      padding: 10,
      borderRadius: 10,
      marginVertical: 10,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 5,
      elevation: 3,
    },
    historyText: {
      fontSize: 14,
      color: isDarkMode ? "#FFFFFF" : "#3E2723",
    },
    zoneLabel: {
      fontWeight: "bold",
      fontSize: 16
    },
    footer: {
      padding: 15,
      alignItems: "center",
      backgroundColor: isDarkMode ? "#333333" : "#5D4037", 
      elevation: 8,
      marginBottom: -5,
    },
    backButton: {
      backgroundColor: "#424242",
      paddingVertical: 12,
      paddingHorizontal: 25,
      borderRadius: 10,
      alignItems: "center",
    },

    statusIndicator: {
      marginTop: 10,
      alignItems: "center",
      padding: 5,
      borderRadius: 10,
      backgroundColor: "rgba(0,0,0,0.1)",
    },
    statusText: {
      fontSize: 14,
      fontWeight: "bold",
    },
    
    statusOn: {
      color: "#4CAF50",
    },
    
    statusOff: {
      color: "#D84315",
    },
    controlCont: {
      marginVertical: 5,
      padding: 15,
      backgroundColor: isDarkMode ? "#424242" : "#FFF3E0",
      borderRadius: 10,
    },
    controlTitle: {
      fontSize: 24,
      fontWeight: "bold",
      color: isDarkMode ? "#FFFFFF" : "#3E2723",
      textAlign: "center",
    },
    controlModule: {
      fontSize: 18,
      fontWeight: "bold",
      color: isDarkMode ? "#FFFFFF" : "#3E2723",
    }
  });
