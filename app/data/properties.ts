import { Property } from "../types/property";

export const properties: Property[] = [];

// Convert RentCast property to our Property type
export const convertToProperty = (rentCastProperty: any): Property => {
  return {
    id: rentCastProperty.id,
    
    // Enhanced address structure
    address: {
      street: rentCastProperty.formattedAddress || '',
      city: rentCastProperty.city || '',
      state: rentCastProperty.state || '',
      zipCode: rentCastProperty.zipCode || '',
      county: rentCastProperty.county,
    },
    
    // Basic property details
    bedrooms: rentCastProperty.bedrooms || 0,
    bathrooms: rentCastProperty.bathrooms || 0,
    squareFeet: rentCastProperty.squareFootage || 0,
    propertyType: rentCastProperty.propertyType || 'Unknown',
    yearBuilt: rentCastProperty.yearBuilt || undefined,
    
    // Financial data structure
    financialData: {
      currentValue: rentCastProperty.lastSalePrice || 0,
      estimatedRent: 0, // Will be calculated or fetched separately
      estimatedROI: 0, // Will be calculated
      estimatedCapRate: 0, // Will be calculated
      estimatedOccupancyRate: 95, // Default occupancy rate
      estimatedRevenue: 0, // Will be calculated
      estimatedExpenses: 0, // Will be calculated
      estimatedProfit: 0, // Will be calculated
    },
    
    // Ownership and tracking
    status: 'active' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    
    estimatedValue: rentCastProperty.lastSalePrice || 0,
    estimatedRent: 0,
    estimatedROI: 0,
    estimatedCapRate: 0,
    estimatedOccupancyRate: 95,
    estimatedRevenue: 0,
    estimatedExpenses: 0,
    estimatedProfit: 0,
    price: rentCastProperty.lastSalePrice || 0,
    history: rentCastProperty.history || {},
  };
};

  /* Example 1 rentCastProperty: 
    {
    "id": "4218-Packard-St,-Apt-2,-Ann-Arbor,-MI-48108",
    "formattedAddress": "4218 Packard St, Apt 2, Ann Arbor, MI 48108",
    "addressLine1": "4218 Packard St",
    "addressLine2": "Apt 2",
    "city": "Ann Arbor",
    "state": "MI",
    "zipCode": "48108",
    "county": "Washtenaw",
    "latitude": 42.244635,
    "longitude": -83.676402,
    "propertyType": "Condo",
    "bedrooms": 2,
    "bathrooms": 1,
    "squareFootage": 768,
    "yearBuilt": 1965,
    "assessorID": "L -12-12-226-020",
    "legalDescription": "OLD SID - L 12-095-020-00 PI 71-20 UNIT 20 BLDG B ARBOR HEIGHTS CONDO",
    "subdivision": "ARBOR HEIGHTS CONDO",
    "lastSaleDate": "2018-02-07T00:00:00.000Z",
    "lastSalePrice": 55000,
    "features": {
        "architectureType": "Multi-level",
        "exteriorType": "Aluminum / Vinyl Siding",
        "foundationType": "Slab / Mat / Raft",
        "heating": true,
        "heatingType": "Baseboard Electric",
        "unitCount": 1
    },
    "taxAssessments": {
        "2015": {
            "year": 2015,
            "value": 20100,
            "land": null,
            "improvements": null
        },
        "2016": {
            "year": 2016,
            "value": 25800,
            "land": null,
            "improvements": null
        },
        "2017": {
            "year": 2017,
            "value": 27200,
            "land": null,
            "improvements": null
        },
        "2018": {
            "year": 2018,
            "value": 28400,
            "land": null,
            "improvements": null
        },
        "2019": {
            "year": 2019,
            "value": 28100,
            "land": null,
            "improvements": null
        },
        "2020": {
            "year": 2020,
            "value": 41900,
            "land": null,
            "improvements": null
        },
        "2021": {
            "year": 2021,
            "value": 41700,
            "land": null,
            "improvements": null
        },
        "2022": {
            "year": 2022,
            "value": 46000,
            "land": null,
            "improvements": null
        },
        "2023": {
            "year": 2023,
            "value": 50000,
            "land": null,
            "improvements": null
        },
        "2024": {
            "year": 2024,
            "value": 65067,
            "land": null,
            "improvements": null
        }
    },
    "propertyTaxes": {
        "2015": {
            "year": 2015,
            "total": 481
        },
        "2016": {
            "year": 2016,
            "total": 503
        },
        "2017": {
            "year": 2017,
            "total": 1427
        },
        "2018": {
            "year": 2018,
            "total": 1486
        },
        "2019": {
            "year": 2019,
            "total": 1501
        },
        "2020": {
            "year": 2020,
            "total": 1584
        },
        "2021": {
            "year": 2021,
            "total": 1638
        },
        "2022": {
            "year": 2022,
            "total": 1687
        },
        "2023": {
            "year": 2023,
            "total": 1770
        },
        "2024": {
            "year": 2024,
            "total": 1874
        }
    },
    "history": {
        "2001-06-14": {
            "event": "Sale",
            "date": "2001-06-14T00:00:00.000Z",
            "price": 35000
        },
        "2011-12-14": {
            "event": "Sale",
            "date": "2011-12-14T00:00:00.000Z",
            "price": 21011
        },
        "2012-04-09": {
            "event": "Sale",
            "date": "2012-04-09T00:00:00.000Z",
            "price": 21011
        },
        "2016-04-22": {
            "event": "Sale",
            "date": "2016-04-22T00:00:00.000Z",
            "price": 55000
        },
        "2016-05-25": {
            "event": "Sale",
            "date": "2016-05-25T00:00:00.000Z",
            "price": 55000
        },
        "2018-02-07": {
            "event": "Sale",
            "date": "2018-02-07T00:00:00.000Z",
            "price": 55000
        }
    },
    "owner": {
        "names": [
            "Biswajit Panja",
            "Priyanka Meharia"
        ],
        "type": "Individual",
        "mailingAddress": {
            "id": "2956-Leslie-Park-Cir,-Ann-Arbor,-MI-48105",
            "formattedAddress": "2956 Leslie Park Cir, Ann Arbor, MI 48105",
            "addressLine1": "2956 Leslie Park Cir",
            "addressLine2": null,
            "city": "Ann Arbor",
            "state": "MI",
            "zipCode": "48105"
        }
    },
    "ownerOccupied": false
}

    Example 2 rentCastProperty:
    [{
    "id": "1329-N-44th-St,-Phoenix,-AZ-85008",
    "formattedAddress": "1329 N 44th St, Phoenix, AZ 85008",
    "addressLine1": "1329 N 44th St",
    "addressLine2": null,
    "city": "Phoenix",
    "state": "AZ",
    "zipCode": "85008",
    "county": "Maricopa",
    "latitude": 33.462736,
    "longitude": -111.986457,
    "propertyType": "Single Family",
    "bathrooms": 1,
    "squareFootage": 1408,
    "lotSize": 1524,
    "yearBuilt": 1966,
    "assessorID": "125-17-119A",
    "legalDescription": "EASTWOOD TOWNHOUSES",
    "subdivision": "EASTWOOD TOWNHOUSES",
    "zoning": "M-M",
    "lastSaleDate": "2003-06-05T00:00:00.000Z",
    "lastSalePrice": 86000,
    "features": {
        "cooling": true,
        "coolingType": "Refrigeration",
        "exteriorType": "Block",
        "floorCount": 2,
        "garage": true,
        "garageSpaces": 2,
        "garageType": "Carport",
        "heating": true,
        "heatingType": "Forced Air",
        "roofType": "Asphalt",
        "roomCount": 6,
        "unitCount": 1
    },
    "taxAssessments": {
        "2023": {
            "year": 2023,
            "value": 20830,
            "land": 4160,
            "improvements": 16670
        },
        "2024": {
            "year": 2024,
            "value": 26370
        }
    },
    "propertyTaxes": {
        "2022": {
            "year": 2022,
            "total": 752
        },
        "2023": {
            "year": 2023,
            "total": 782
        }
    },
    "history": {
        "2003-06-05": {
            "event": "Sale",
            "date": "2003-06-05T00:00:00.000Z",
            "price": 86000
        }
    },
    "owner": {
        "names": ["MOHAMMED ISLAM", "MONIRA ISLAM"],
        "mailingAddress": {
            "id": "1329-N-44th-St,-Phoenix,-AZ-85008",
            "formattedAddress": "1329 N 44th St, Phoenix, AZ 85008",
            "addressLine1": "1329 N 44th St",
            "addressLine2": null,
            "city": "Phoenix",
            "state": "AZ",
            "zipCode": "85008"
        }
    },
    "ownerOccupied": true
}]

    */