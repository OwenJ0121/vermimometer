import React, { useEffect, useState, useMemo } from "react";
import { StyleSheet, Text, View, ScrollView, Image, Pressable, ImageBackground } from "react-native";
import { Calendar } from "react-native-calendars";
import { Link } from "expo-router";
import { IconSymbol } from "@/components/ui/IconSymbol";
import { useSettings } from "@/SettingsContext";
import { useHistoricalSensorData } from "@/hooks/useHIstoricalSensorData";
import { useSensorAlerts } from "@/hooks/useSensorAlerts";

const Index = () => {
  const { temperatureUnit, isDarkMode, gasUnit } = useSettings();
  const [selectedDate, setSelectedDate] = useState(null);


  useEffect(() => {
    setSelectedDate(new Date().toISOString().split("T")[0]);
  }, []);

  const { temperature1, temperature2, moisture1, moisture2, moisture3, moisture4, gas } = useHistoricalSensorData(selectedDate, temperatureUnit, gasUnit);
  
  const [alertTriggered, setAlertTriggered] = useState({});


  const getLevelIndicator = (value, type) => {
    if (typeof value !== "number") return "Unknown";
  
    const levels = {
      temperature: [
        { max: 15, label: "Low" },
        { max: 25, label: "Normal" },
        { max: Infinity, label: "High" },
      ],
      moisture: [
        { max: 75, label: "Dry" },
        { max: 86, label: "Optimal" },
        { max: Infinity, label: "Wet" },
      ],
      gas: [
        { max: 800, label: "Safe" },
        { max: 1000, label: "Moderate" },
        { max: Infinity, label: "Hazardous" },
      ],
    };
  
    return levels[type].find(({ max }) => value <= max)?.label || "Unknown";
  };

  const sensorData = useMemo(() => ({
    temperature1: { data: temperature1 ? [{ timestamp: Date.now(), value: temperature1 }] : [] },
    temperature2: { data: temperature2 ? [{ timestamp: Date.now(), value: temperature2 }] : [] },
    gas: { data: gas ? [{ timestamp: Date.now(), value: gas }] : [] },
    moisture1: { data: moisture1 ? [{ timestamp: Date.now(), value: moisture1 }] : [] },
    moisture2: { data: moisture2 ? [{ timestamp: Date.now(), value: moisture2 }] : [] },
    moisture3: { data: moisture3 ? [{ timestamp: Date.now(), value: moisture3 }] : [] },
    moisture4: { data: moisture4 ? [{ timestamp: Date.now(), value: moisture4 }] : [] },
  }), [temperature1, temperature2, gas, moisture1, moisture2, moisture3, moisture4]);

  useSensorAlerts({
    sensorData,
    gasUnit,
    temperatureUnit,
    controlMod: false,
    alertTriggered,
    setAlertTriggered,
  });

  const sensors = [
    { 
      title: "Temperature (Zones 1 & 2)", 
      icon: "thermometer.high", 
      unit: temperatureUnit === "Celsius" ? "°C" : "°F", 
      value: temperature1, 
      level: getLevelIndicator(temperature1, "temperature"),
      link: "/tempView" 
    },
    { 
      title: "Temperature (Zones 3 & 4)", 
      icon: "thermometer.high", 
      unit: temperatureUnit === "Celsius" ? "°C" : "°F", 
      value: temperature2, 
      level: getLevelIndicator(temperature2, "temperature"),
      link: "/tempView" 
    },
    { 
      title: "Gas (All Zones)", 
      icon: "gauge.badge.plus", 
      unit: gasUnit || "PPM", 
      value: gas, 
      level: getLevelIndicator(gas, "gas"),
      link: "/gasView" 
    },
    { 
      title: "Moisture (Zone 1)", 
      icon: "water.waves", 
      unit: "%",
      value: moisture1, 
      level: getLevelIndicator(moisture1, "moisture"),
      link: "/moistView" 
    },
    { 
      title: "Moisture (Zone 2)", 
      icon: "water.waves", 
      unit: "%",
      value: moisture2, 
      level: getLevelIndicator(moisture2, "moisture"),
      link: "/moistView" 
    },
    { 
      title: "Moisture (Zone 3)", 
      icon: "water.waves", 
      unit: "%",
      value: moisture3, 
      level: getLevelIndicator(moisture3, "moisture"),
      link: "/moistView" 
    },
    { 
      title: "Moisture (Zone 4)", 
      icon: "water.waves", 
      unit: "%",
      value: moisture4, 
      level: getLevelIndicator(moisture4, "moisture"),
      link: "/moistView" 
    }
  ];
  
  
  return (
    <ImageBackground 
    source={require("@/assets/images/Background.png")}
    style={[styles.background, isDarkMode ? styles.darkBackground : null]}>

    <ScrollView contentContainerStyle= {{ flexGrow: 1, paddingBottom: 60}} style={[styles.container, isDarkMode ? styles.darkContainer : null]}>
      <View style={[styles.header, isDarkMode ? styles.darkHeader : null]}>
        <Text style={styles.title}>Home</Text>
        <Link href="/settings" asChild>
          <Pressable style={styles.settingsButton}>
            <IconSymbol size={24} name="gear" color="#FFFFFF" />
          </Pressable>
        </Link>
      </View>

      <Image source={require("@/assets/images/Nightcrawler.png")} style={styles.imgStyle} />


      <View style={[styles.sectionContainer, isDarkMode ? styles.darksectionCont : null]}>
        <Text style={[styles.head, isDarkMode ? styles.darkHead : null]}>Current Date</Text>
        <Calendar
          onDayPress={(day) => setSelectedDate(day.dateString)}
          markedDates={{ [selectedDate]: { selected: true, selectedColor: "#8B5E3B" } }}
          theme={{
            ...calendarTheme,
            ...(isDarkMode ? calendarDarkTheme : {}),
          }}
          style={styles.calendar}
        />

      </View>

      <View style={[styles.sectionContainer, isDarkMode ? styles.darksectionCont : null]}>
        <Text style={[styles.head, isDarkMode ? styles.darkHead : null]}>Latest Readings for ({selectedDate}): </Text>
        {sensors.map((sensor, index) => (
          <View key={index} style={styles.sensorContainer}>
            <Text style={[styles.label, isDarkMode ? styles.darklabel : null]}>
              {sensor.title}
            </Text>
            <View style={styles.rowContainer}>
              <Text style={[styles.label, isDarkMode ? styles.darklabel : null]}>Value:</Text>
              <Text style={[styles.value, isDarkMode ? styles.darkvalue : null, { textAlign: "right" }]}>
                {sensor.value !== null ? `${sensor.value} ${sensor.unit}` : "Loading..."}
              </Text>
            </View>
            <View style={styles.rowContainer}>
              <Text style={[styles.label, isDarkMode ? styles.darklabel : null]}>Level:</Text>
              <Text style={[styles.level, { textAlign: "right" }]}>
                {sensor.level}
              </Text>
            </View>
          </View>
        ))}
      </View>


      <View style={[styles.sectionContainer, isDarkMode ? styles.darksectionCont : null]}>
        <Text style={[styles.head, isDarkMode ? styles.darkHead : null]}>Environmental Parameters</Text>
        <View style={styles.rowContainer}>
        {sensors
        .filter(sensor => 
          sensor.title === "Temperature (Zones 1 & 2)" || 
          sensor.title === "Moisture (Zone 1)" || 
          sensor.title === "Gas (All Zones)"
        )
        .map((sensor, index) => (

        <Pressable key={index}  style={styles.detailsButton}>
        <View style={styles.button}>
            <IconSymbol size={40} name={sensor.icon} color="#F5F5DC" />            
            <Link href={sensor.link} asChild>
                <Text style={styles.infoText}>View Environmental Parameters</Text>
            </Link>
          </View>
          </Pressable>
        ))}
        </View>
      </View>
    </ScrollView>
    </ImageBackground>
  );
};

export default Index;

const calendarTheme = {
  calendarBackground: "#FFF8DC",
  selectedDayBackgroundColor: "#8B5E3B",
  selectedDayTextColor: "white",
  todayTextColor: "#FF4500",
  dayTextColor: "#333",
  arrowColor: "#8B5E3B",
  monthTextColor: "#8B5E3B",
};

const calendarDarkTheme = {
  calendarBackground: "#333333",
  selectedDayBackgroundColor: "#FFFFFF",
  selectedDayTextColor: "#333",
  todayTextColor: "#FF6347",
  dayTextColor: "#DDDDDD",
  arrowColor: "#8B5E3B",
  monthTextColor: "#FFFFFF"
};

const styles = StyleSheet.create({
  darkContainer: { 
    backgroundColor: "transparent" 
  },
  settingsButton: { 
    position: "absolute", 
    right: 20, 
    top: 15 
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  header: {
    backgroundColor: "#5D4037",
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    elevation: 8,
    paddingVertical: 10,
  },
  darkHeader: {
    backgroundColor: "#333333",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    elevation: 8,
    paddingVertical: 10,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "bold",
    textAlign: "center",
  },
  sensorContainer: {
    marginBottom: 15,  
    paddingVertical: 10, 
    paddingHorizontal: 5,
  },

  label: { 
    fontSize: 16, 
    fontWeight: "bold", 
    color:"#5D4037",
    flex: 1
  },

  darklabel: {      
    fontSize: 16, 
    fontWeight: "bold", 
    color:"#BBBBBB",
    flex: 1
  },
  value: { 
    fontSize: 16, 
    color:"#3E2723",
    flex: 2
  },
  darkvalue: { 
    fontSize: 16, 
    color: "#FFFFFF",
    flex: 2
  },
  level: { 
    fontSize: 16, 
    fontWeight: "bold", 
    color: "#D84315",
    flex: 2
  },
  darkLevel: {
    fontSize: 16, 
    fontWeight: "bold", 
    color: "#FF7043", 
    flex: 2,
  },
  imgStyle: {
    width: "90%",
    height: 150,
    alignSelf: "center",
    marginVertical: 15,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: "#8B5E3B",
  },
  sectionContainer: {
    backgroundColor: "#FFF8DC",
    borderRadius: 15,
    marginHorizontal: 20,
    marginVertical: 10,
    padding: 15,
    elevation: 3,
  },
  head: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
    color: "#3E2723",
  },
  calendar: {
    borderRadius: 15,
    padding: 10,
    elevation: 3,
  },
  rowContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    flexWrap: "wrap",
  },
  button: {
    width: 150,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3E2723",
    padding: 15,
    margin: 5,
    elevation: 4,
  },
  buttonText: {
    color: "#F5F5DC",
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 5,
  },
  infoText: {
    fontSize: 14,
    textAlign: "center",
    color: "#F5F5DC",
  },
  darksectionCont: {
    backgroundColor: "#333333",
    borderRadius: 15,
    marginHorizontal: 20,
    marginVertical: 10,
    padding: 15,
    elevation: 3,
  },
  darkHead: {
    fontSize: 22,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 10,
    color: "#FFFFFF",
  },
  detailsButton: {
    width: 150,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3E2723",
    padding: 15,
    margin: 5,
    elevation: 4,
  },
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    backgroundColor: '#F1F8E9'
  },
  darkBackground: {
    flex: 1,
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    backgroundColor: '#1E1E1E'
  }  
  
});
