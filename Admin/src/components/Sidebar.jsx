import React from 'react'
import { NavLink } from 'react-router-dom'
import { assets } from '../assets/assets'


const Sidebar = () => {
  return (
    <div className='w-[18%] min-h-screen border-r-2'>
        <div className='flex flex-col gap-4 pt-6 pl-[20%] text-[15px] '>
            <NavLink className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/'>
            <svg className='w-5 h-5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' aria-hidden='true'>
              <rect x='3' y='3' width='7' height='9' rx='1' strokeLinecap='round' strokeLinejoin='round' />
              <rect x='14' y='3' width='7' height='5' rx='1' strokeLinecap='round' strokeLinejoin='round' />
              <rect x='14' y='12' width='7' height='9' rx='1' strokeLinecap='round' strokeLinejoin='round' />
              <rect x='3' y='16' width='7' height='5' rx='1' strokeLinecap='round' strokeLinejoin='round' />
            </svg>
            <p className='hidden md:block'>Dashboard</p>

            </NavLink>

            <NavLink  className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/add'>
            <img className='w-5 h-5' src={assets.add_icon} alt="" />
            <p className='hidden md:block'>Add Items</p>

            </NavLink>

            <NavLink className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/list'>
            <img className='w-5 h-5' src={assets.order_icon} alt="" />
            <p className='hidden md:block'>List Items</p>

            </NavLink>

            <NavLink className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/orders'>
            <img className='w-5 h-5' src={assets.order_icon} alt="" />
            <p className='hidden md:block'>Orders</p>

            </NavLink>

            <NavLink className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/inventory'>
            <img className='w-5 h-5' src={assets.parcel_icon} alt="" />
            <p className='hidden md:block'>Inventory</p>

            </NavLink>

            <NavLink className='flex items-center gap-3 border border-gray-300 border-r-0 px-3 py-2 rounded-l ' to='/forecasting'>
            <svg className='w-5 h-5 shrink-0' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8' aria-hidden='true'>
              <path d='M4 19V5m0 14h16M7 15l4-4 3 2 5-6' strokeLinecap='round' strokeLinejoin='round' />
              <path d='M16 7h3v3' strokeLinecap='round' strokeLinejoin='round' />
            </svg>
            <p className='hidden md:block'>Forecasting</p>

            </NavLink>
        </div>
      
    </div>
  )
}

export default Sidebar
