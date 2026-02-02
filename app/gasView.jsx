import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View, ScrollView, ImageBackground, TouchableOpacity, Alert } from "react-native";
import { LineChart } from "react-native-gifted-charts";
import { db } from "@/firebaseConfig";
import { updateDoc, doc, onSnapshot, serverTimestamp, collection, addDoc } from "firebase/firestore";
import { useSettings } from "@/SettingsContext";
import { useRouter } from "expo-router";


const Stat = () => {

  const router = useRouter();
  const { isDarkMode, gasUnit } = useSettings();
  const [sensorData, setSensorData] = useState({
    gas: { data: [] },
  });

  const [controlMod, setControlModules] = useState({
    Efan: { status: false }
  });

  const [alertTriggered, setAlertTriggered] = useState(false); // Flag to track alert status

  const formatValue = (value) => {
    if (gasUnit === "Percentage") {
      // Assuming 10000 ppm = 100%, adjust if needed
      const percent = (value / 10000);
      return percent.toFixed(2);
    }
    return value.toFixed(2);
  };

  useEffect(() => {
    const fetchData = (sensor) => {
      const historicalRef = collection(db, "sensorData", sensor, "historicalData");
      
      return onSnapshot(historicalRef, (snapshot) => {
        const newData = snapshot.docs.map((docSnap, index) => {
          const { value = 0, timestamp } = docSnap.data();
          return {
            value,
            index,
            timestamp: timestamp?.toDate() || new Date()
          };
        });
  
        setSensorData((prev) => ({
          ...prev,
          [sensor]: {
            data: newData.sort((a, b) => a.timestamp - b.timestamp).slice(-20),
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
  
    const sensorUnsubscribes = ["gas"].map(fetchData);
    const controlUnsubscribes = ["Efan"].map(fetchControlModule);
  
    return () => {
      sensorUnsubscribes.forEach((unsubscribe) => unsubscribe());
      controlUnsubscribes.forEach((unsubscribe) => unsubscribe());
    };
  }, []);

  useEffect(() => {
    const alertThresholds = {
      moderate: 800,   // ppm
      hazardous: 1000  // ppm
    };
  
    const gasData = sensorData["gas"]?.data;
    if (!gasData || gasData.length === 0) return;
  
    const latestValue = gasData[gasData.length - 1].value;
    const ppmValue = gasUnit === "%" ? (latestValue / 100) * 10000 : latestValue;
  
    let alertMessage = "";
  
    if (ppmValue > alertThresholds.hazardous && !alertTriggered) {
      alertMessage = `☠️ GAS ALERT: Hazardous level detected! (${ppmValue.toFixed(2)} ppm)`;
      setAlertTriggered(true); // Mark alert as triggered
    } else if (ppmValue > alertThresholds.moderate && !alertTriggered) {
      alertMessage = `⚠️ GAS ALERT: Moderate level detected! (${ppmValue.toFixed(2)} ppm)`;
      setAlertTriggered(true); // Mark alert as triggered
    }

    if (alertMessage) {
      Alert.alert("⚠️ Gas Sensor Alert", alertMessage);
    }

    // Reset the alertTriggered flag if the value drops below the threshold
    if (ppmValue <= alertThresholds.moderate && alertTriggered) {
      setAlertTriggered(false); // Reset the flag once the value is back below threshold
    }

  }, [sensorData, gasUnit, controlMod, alertTriggered]);  // Include alertTriggered in dependencies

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

  const getLevelIndicator = (value) => {
    const ppmValue = gasUnit === "%" ? (value / 100) * 10000 : value;

    if (ppmValue <= 800) return <Text>Safe</Text>;
    if (ppmValue > 800 && ppmValue <= 1000) return <Text>Moderate</Text>;
    if (ppmValue > 1000) return <Text>Hazardous</Text>;
  };

  const dynamicStyles = getStyles(isDarkMode);

  return (
    <ImageBackground 
      source={require("@/assets/images/Background.png")}
      style={[dynamicStyles.background, isDarkMode ? dynamicStyles.darkBackground : null]}>

      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 60 }} style={dynamicStyles.container}>
        <View style={dynamicStyles.header}>
          <Text style={dynamicStyles.title}>Gas Level</Text>
        </View>

        {Object.entries(sensorData).map(([sensor, { data }], i) => (
          <View key={i} style={dynamicStyles.sectionContainer}>
            <Text style={dynamicStyles.zoneLabel}>All Zones</Text>
            
            <ScrollView horizontal style={dynamicStyles.chartContainer}>
              <LineChart
                data={data.map((d, idx) => ({ value: gasUnit === "%" ? (d.value / 10000) * 100 : d.value, index: idx }))}
                hideYAxisText={false}
                thickness={3}
                showGrid
                color={"#FFC107"}
                width={Math.max(400, data.length * 30 || 400)}
                dataPointsColor={"#FFC107"}
                isAnimated={false}
                spacing={40}
                hideDataPoints={false}
                adjustToWidth={true}
              />
            </ScrollView>

            <View style={dynamicStyles.textContainer}>
              <Text style={dynamicStyles.label}>Current Reading:</Text>
              <Text style={dynamicStyles.value}>
                {data.length > 0 ? formatValue(data[data.length - 1].value) : "N/A"} {gasUnit}
              </Text>
            </View>

            <View style={dynamicStyles.textContainer}>
              <Text style={dynamicStyles.label}>Level Indicator:</Text>
              <Text style={dynamicStyles.level}>
                {getLevelIndicator(data.length > 0 ? data[data.length - 1].value : 0)}
              </Text>
            </View>

            <View style={dynamicStyles.controlCont}>
              <Text style={dynamicStyles.controlModule}>Fan Control</Text>
              <TouchableOpacity 
                style={[dynamicStyles.sensorButton, controlMod.Efan.status ? dynamicStyles.buttonOn : dynamicStyles.buttonOff]} 
                onPress={() => toggleControl("Efan")}>
                <Text style={dynamicStyles.buttonText}>{controlMod.Efan.status ? "Turn Off" : "Turn On"}</Text>
              </TouchableOpacity>

              <View style={dynamicStyles.statusIndicator}>
                <Text style={[dynamicStyles.statusText, controlMod.Efan.status ? dynamicStyles.statusOn : dynamicStyles.statusOff]}>
                  {controlMod.Efan.status ? "Fan is ON" : "Fan is OFF"}
                </Text>
              </View>
            </View>

            <Text style={dynamicStyles.label}>Historical Readings:</Text>
            <View style={dynamicStyles.historyContainer}>
              <ScrollView nestedScrollEnabled>
                {data.map((d, index) => (
                  <Text key={index} style={dynamicStyles.historyText}>
                    {index + 1}. {formatValue(d.value)} {gasUnit} - {d.timestamp.toLocaleString()}
                  </Text>
                ))}
              </ScrollView>
            </View>
          </View>
        ))}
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
