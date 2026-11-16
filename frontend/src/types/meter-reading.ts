
export interface MeterReading {
    calculation_id?: string | number;
    reading_id: string | number;
    date: string;
    time?: string;
    reading: number;
}


export interface MeterReadingCollection {

    readings: MeterReading[];
    count: number;
    timestamp: string;
}